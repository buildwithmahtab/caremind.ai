import logging
import time
from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from sqlalchemy.orm import Session

from app.core.config import settings
from app.repositories.ai_operation_logs import AIOperationLogRepository

logger = logging.getLogger(__name__)


class VoiceTranscriptionService:
    """Push-to-talk Speech-to-Text using Gemini multimodal audio input."""

    def __init__(
        self,
        api_key: str | None = None,
        model_name: str | None = None,
        timeout_seconds: float | None = None,
        log_repository: AIOperationLogRepository | None = None,
    ):
        self.api_key = (api_key if api_key is not None else settings.gemini_api_key).strip()
        self.model_name = (model_name or settings.gemini_model).strip()
        self.timeout_seconds = timeout_seconds or settings.gemini_timeout_seconds
        self.log_repository = log_repository or AIOperationLogRepository()

    def transcribe(
        self,
        db: Session,
        *,
        audio_bytes: bytes,
        mime_type: str = "audio/webm",
    ) -> tuple[str, str]:
        if not self.api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Gemini API key is not configured on the backend.",
            )
        if not audio_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Audio payload is empty.",
            )

        start = time.perf_counter()
        try:
            client = genai.Client(
                api_key=self.api_key,
                http_options=types.HttpOptions(timeout=int(self.timeout_seconds * 1000)),
            )
            response = client.models.generate_content(
                model=self.model_name,
                contents=[
                    "Transcribe this speech accurately. The speaker may use Hindi, Hinglish (Hindi+English), or English. Return only the transcript text.",
                    types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                ],
            )
            transcript = (getattr(response, "text", None) or "").strip()
            if not transcript:
                raise ValueError("Empty transcript returned.")
        except TimeoutError as exc:
            self._log(db, start, "failure", "timeout")
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Voice transcription timed out.",
            ) from exc
        except genai_errors.APIError as exc:
            logger.warning("Gemini STT error (status=%s)", getattr(exc, "code", "unknown"))
            self._log(db, start, "failure", "api_error")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Voice transcription failed due to an upstream Gemini error.",
            ) from exc
        except ValueError as exc:
            self._log(db, start, "failure", "invalid_output")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc
        except Exception as exc:
            logger.warning("Unexpected STT error: %s", type(exc).__name__)
            self._log(db, start, "failure", "internal_error")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to transcribe audio.",
            ) from exc

        self._log(db, start, "success", None)
        return transcript, self.model_name

    def _log(
        self,
        db: Session,
        start: float,
        status_str: str,
        error_category: str | None,
    ) -> None:
        try:
            self.log_repository.create(
                db,
                operation_name="voice_transcribe",
                model_name=self.model_name,
                prompt_version="stt_v1",
                duration_ms=int((time.perf_counter() - start) * 1000),
                status=status_str,
                error_category=error_category,
            )
        except Exception:
            db.rollback()
