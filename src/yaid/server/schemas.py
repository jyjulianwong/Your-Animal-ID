from typing import Literal

from pydantic import BaseModel, Field

from yaid.analysis import Result
from yaid.rosters import Kind


class QuestionOut(BaseModel):
    id: str
    kind: Literal["choice", "spectrum"]
    prompt: str
    options: list[str] = Field(default_factory=list)  # choice: the labels, in order
    left: str = ""  # spectrum: the labels at either end
    right: str = ""


class QuestionsOut(BaseModel):
    questions: list[QuestionOut]


class AnswerIn(BaseModel):
    id: str = Field(max_length=40)
    choice: int = Field(ge=0, le=9)  # a choice's index, or 0 to 4 on a spectrum


class PhotoIn(BaseModel):
    mime_type: str = Field(max_length=20)
    data: str = Field(max_length=8_000_000)  # base64; the exact limit is in settings


class AnalyzeIn(BaseModel):
    nickname: str = Field(min_length=1, max_length=24)
    answers: list[AnswerIn] = Field(max_length=40)
    photo: PhotoIn | None = None  # the selfie: the language model looks at it too


class AnalyzeOut(Result):
    pass


class PortraitIn(BaseModel):
    kind: Kind
    id: str = Field(max_length=60)
    scene: str = Field(min_length=1, max_length=400)
    photo: PhotoIn


class PortraitOut(BaseModel):
    mime_type: str
    data: str  # base64
