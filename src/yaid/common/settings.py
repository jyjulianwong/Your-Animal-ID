from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for every Your Animal ID deployable.

    Values are read from `YAID_`-prefixed environment variables, falling back to a
    git-ignored `.env` file for local development. The deployed Lambda gets the same names
    as function environment variables from Terraform; secrets are fetched from SSM at
    runtime by the caller, never stored here.
    """

    model_config = SettingsConfigDict(env_prefix="YAID_", env_file=".env", extra="ignore")

    aws_region: str = "eu-west-2"
    log_level: str = "INFO"

    # server/ only. Comma-separated exact origins, no wildcards. Empty means no cross-origin
    # access.
    cors_allowed_origins: str = ""

    # Models are "<provider>/<model id>". The language model writes the result and the
    # scene; the image model draws the portrait. Keys come from the environment locally and
    # from SSM parameters (named by the *_param settings) in the deployed Lambda.
    language_model: str = "openrouter/google/gemini-2.5-flash"
    text_to_image_model: str = "gemini/gemini-nano-banana-3"
    openrouter_api_key: str = ""
    gemini_api_key: str = ""
    ssm_openrouter_param: str = ""
    ssm_gemini_param: str = ""

    # API Gateway cuts a request off at 30 s; each call is bounded to fit inside that.
    language_timeout_seconds: float = 15.0
    image_timeout_seconds: float = 26.0
    # Largest accepted selfie, in bytes after decoding (the client shrinks it first).
    max_photo_bytes: int = 4_000_000


def get_settings() -> Settings:
    return Settings()
