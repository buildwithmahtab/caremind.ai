import logging
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from app.core.config import settings
from app.schemas.patient_analysis import PatientAnalysisStructured

logger = logging.getLogger(__name__)


class GeminiConfigurationError(Exception):
    """Raised when Gemini is not configured (e.g. missing API key)."""


class GeminiAPIError(Exception):
    """Raised when the Gemini API call fails or times out."""


class GeminiTimeoutError(GeminiAPIError):
    """Raised when the Gemini API call times out."""


class GeminiRateLimitError(GeminiAPIError):
    """Raised when the Gemini API returns a rate-limit (429) error."""


class GeminiInvalidOutputError(Exception):
    """Raised when Gemini returns malformed or schema-invalid output."""


class GeminiClient:
    """Wrapper around the official google-genai SDK for structured profile analysis."""

    def __init__(
        self,
        api_key: str | None = None,
        model_name: str | None = None,
        timeout_seconds: float | None = None,
    ):
        self.api_key = (api_key if api_key is not None else settings.gemini_api_key).strip()
        self.model_name = (model_name or settings.gemini_model).strip()
        self.timeout_seconds = timeout_seconds or settings.gemini_timeout_seconds
        self.last_token_usage: dict[str, int | None] = {
            "input_tokens": None,
            "output_tokens": None,
        }

    def analyze_patient_profile(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
    ) -> PatientAnalysisStructured:
        if not self.api_key:
            raise GeminiConfigurationError(
                "Gemini API key is not configured on the backend. Set GEMINI_API_KEY in backend/.env."
            )

        try:
            client = genai.Client(
                api_key=self.api_key,
                http_options=types.HttpOptions(timeout=int(self.timeout_seconds * 1000)),
            )
            response = client.models.generate_content(
                model=self.model_name,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=PatientAnalysisStructured,
                    temperature=0.1,
                ),
            )
        except TimeoutError as exc:
            logger.warning("Gemini request timed out after %.1fs", self.timeout_seconds)
            raise GeminiTimeoutError("Gemini request timed out. Please try again.") from exc
        except genai_errors.APIError as exc:
            code = getattr(exc, "code", None)
            logger.warning("Gemini API error (status=%s)", code or "unknown")
            if code == 429:
                raise GeminiRateLimitError("Gemini API rate limit exceeded. Please wait and try again.") from exc
            raise GeminiAPIError("Gemini API request failed. Please check your configuration and try again.") from exc
        except Exception as exc:
            logger.warning("Unexpected Gemini client error: %s", type(exc).__name__)
            raise GeminiAPIError("Unable to complete Gemini analysis due to an upstream error.") from exc

        usage = getattr(response, "usage_metadata", None)
        self.last_token_usage = {
            "input_tokens": getattr(usage, "prompt_token_count", None) if usage else None,
            "output_tokens": getattr(usage, "candidates_token_count", None) if usage else None,
        }

        raw_text = getattr(response, "text", None)
        if not raw_text or not isinstance(raw_text, str):
            raise GeminiInvalidOutputError("Gemini returned an empty response.")

        try:
            return PatientAnalysisStructured.model_validate_json(raw_text)
        except ValidationError as exc:
            logger.warning("Gemini output failed Pydantic validation: %d errors", exc.error_count())
            raise GeminiInvalidOutputError(
                "Gemini returned a response that did not match the required analysis schema."
            ) from exc
