import logging
import math
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core.config import settings
from app.services.gemini_client import (
    GeminiAPIError,
    GeminiConfigurationError,
    GeminiInvalidOutputError,
)

logger = logging.getLogger(__name__)

TASK_TYPE_DOCUMENT = "RETRIEVAL_DOCUMENT"
TASK_TYPE_QUERY = "RETRIEVAL_QUERY"


class GeminiEmbeddingClient:
    """Wrapper around google-genai embeddings API."""

    def __init__(
        self,
        api_key: str | None = None,
        model_name: str | None = None,
        timeout_seconds: float | None = None,
    ):
        self.api_key = (api_key if api_key is not None else settings.gemini_api_key).strip()
        self.model_name = (model_name or settings.gemini_embedding_model).strip()
        self.timeout_seconds = timeout_seconds or settings.gemini_timeout_seconds

    def embed_text(self, text: str, *, task_type: str) -> list[float]:
        if not self.api_key:
            raise GeminiConfigurationError(
                "Gemini API key is not configured on the backend. Set GEMINI_API_KEY in backend/.env."
            )

        if not text or not text.strip():
            raise GeminiInvalidOutputError("Cannot generate an embedding for empty text.")

        try:
            client = genai.Client(
                api_key=self.api_key,
                http_options=types.HttpOptions(timeout=int(self.timeout_seconds * 1000)),
            )
            response = client.models.embed_content(
                model=self.model_name,
                contents=text,
                config=types.EmbedContentConfig(task_type=task_type),
            )
        except TimeoutError as exc:
            logger.warning("Gemini embedding request timed out after %.1fs", self.timeout_seconds)
            raise GeminiAPIError("Gemini embedding request timed out. Please try again.") from exc
        except genai_errors.APIError as exc:
            logger.warning("Gemini embedding API error (status=%s)", getattr(exc, "code", "unknown"))
            raise GeminiAPIError("Gemini embedding API request failed. Please check your configuration.") from exc
        except Exception as exc:
            logger.warning("Unexpected Gemini embedding error: %s", type(exc).__name__)
            raise GeminiAPIError("Unable to generate embedding due to an upstream error.") from exc

        embeddings = getattr(response, "embeddings", None)
        if not embeddings or not isinstance(embeddings, list):
            raise GeminiInvalidOutputError("Gemini returned an empty embedding response.")

        values = getattr(embeddings[0], "values", None)
        if not values or not isinstance(values, list):
            raise GeminiInvalidOutputError("Gemini embedding response contained no vector values.")

        vector: list[float] = []
        for v in values:
            if not isinstance(v, (int, float)) or isinstance(v, bool) or not math.isfinite(float(v)):
                raise GeminiInvalidOutputError("Gemini embedding vector contained non-finite or non-numeric values.")
            vector.append(float(v))

        return vector
