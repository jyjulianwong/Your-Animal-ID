import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from yaid import analysis, portrait
from yaid.common.secrets import resolve_secret
from yaid.common.settings import Settings, get_settings
from yaid.llm.errors import ModelUnavailableError, PortraitRefusedError
from yaid.llm.gemini import GeminiImageClient
from yaid.llm.models import ModelConfigError, parse_model
from yaid.llm.openrouter import OpenRouterClient
from yaid.quiz.questions import QUESTIONS
from yaid.quiz.scoring import AnswerError, score
from yaid.rosters import BY_ID
from yaid.server.schemas import (
    AnalyzeIn,
    AnalyzeOut,
    PortraitIn,
    PortraitOut,
    QuestionOut,
    QuestionsOut,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1")

SettingsDep = Annotated[Settings, Depends(get_settings)]


def get_language_model(settings: SettingsDep) -> analysis.LanguageModel:
    ref = parse_model(settings.language_model, frozenset({"openrouter"}))
    key = resolve_secret(
        settings.openrouter_api_key, settings.ssm_openrouter_param, settings.aws_region
    )
    return OpenRouterClient(key, ref.model, settings.language_timeout_seconds)


def get_image_model(settings: SettingsDep) -> portrait.ImageModel:
    ref = parse_model(settings.text_to_image_model, frozenset({"gemini"}))
    key = resolve_secret(settings.gemini_api_key, settings.ssm_gemini_param, settings.aws_region)
    return GeminiImageClient(key, ref.model, settings.image_timeout_seconds)


LanguageModelDep = Annotated[analysis.LanguageModel, Depends(get_language_model)]
ImageModelDep = Annotated[portrait.ImageModel, Depends(get_image_model)]


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/questions", response_model=QuestionsOut)
def questions() -> QuestionsOut:
    """Also the first thing the page asks for, which is how a refused visitor finds out."""
    return QuestionsOut(
        questions=[
            QuestionOut(
                id=q.id,
                kind=q.kind,
                prompt=q.prompt,
                options=[c.label for c in q.choices],
                left=q.left,
                right=q.right,
            )
            for q in QUESTIONS
        ]
    )


@router.post("/analyze", response_model=AnalyzeOut)
async def analyze(
    body: AnalyzeIn, model: LanguageModelDep, settings: SettingsDep
) -> analysis.Result:
    answers = {a.id: a.choice for a in body.answers}
    if len(answers) != len(body.answers):
        raise HTTPException(422, detail={"code": "bad_answers", "message": "Duplicate answers."})
    try:
        profile = score(answers)
    except AnswerError as error:
        raise HTTPException(422, detail={"code": "bad_answers", "message": str(error)}) from error
    nickname = analysis.clean(body.nickname)
    if not nickname:
        raise HTTPException(422, detail={"code": "bad_nickname", "message": "Add a nickname."})
    photo = None
    if body.photo is not None:
        try:
            portrait.check_photo(body.photo.mime_type, body.photo.data, settings.max_photo_bytes)
        except portrait.PhotoError as error:
            raise HTTPException(
                422, detail={"code": "bad_photo", "message": f"{error}."}
            ) from error
        photo = (body.photo.mime_type, body.photo.data)
    return await analysis.categorise(model, nickname, profile, answers, photo)


@router.post("/portrait", response_model=PortraitOut)
async def make_portrait(
    body: PortraitIn, model: ImageModelDep, settings: SettingsDep
) -> PortraitOut:
    if body.id not in BY_ID[body.kind]:
        raise HTTPException(422, detail={"code": "bad_animal", "message": "Unknown animal."})
    try:
        portrait.check_photo(body.photo.mime_type, body.photo.data, settings.max_photo_bytes)
    except portrait.PhotoError as error:
        raise HTTPException(422, detail={"code": "bad_photo", "message": f"{error}."}) from error
    try:
        mime, data = await portrait.draw(
            model, body.kind, body.id, body.scene, body.photo.mime_type, body.photo.data
        )
    except PortraitRefusedError as error:
        raise HTTPException(
            422,
            detail={
                "code": "portrait_refused",
                "message": "The artist couldn’t draw that photo. Try a clear, well-lit selfie.",
            },
        ) from error
    except ModelUnavailableError as error:
        raise HTTPException(
            502,
            detail={
                "code": "model_unavailable",
                "message": "The portrait studio is busy. Please try again.",
            },
        ) from error
    return PortraitOut(mime_type=mime, data=data)


def check_models_configured(settings: Settings) -> None:
    """Fails fast, at start-up, on a malformed model setting."""
    try:
        parse_model(settings.language_model, frozenset({"openrouter"}))
        parse_model(settings.text_to_image_model, frozenset({"gemini"}))
    except ModelConfigError as error:
        raise RuntimeError(f"invalid model setting: {error}") from error
