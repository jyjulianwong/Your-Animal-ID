"""The FastAPI app: docs, health, restrictions and CORS, with the routes under `/v1`."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from yaid.common.logging import configure_logging
from yaid.common.settings import get_settings
from yaid.server.restrictions import apply_restrictions
from yaid.server.routes import check_models_configured, router


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)
    check_models_configured(settings)

    app = FastAPI(
        title="Your Animal ID",
        docs_url="/v1/docs",
        redoc_url="/v1/redoc",
        openapi_url="/v1/openapi.json",
    )
    apply_restrictions(app)
    origins = [o.strip() for o in settings.cors_allowed_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["*"]
    )
    app.include_router(router)
    return app


app = create_app()
