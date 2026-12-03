import json
import logging
import time
from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from sqlalchemy.orm import Session

from app.core.config import settings
from app.repositories.ai_operation_logs import AIOperationLogRepository
from app.repositories.care_tips import CareTipRepository
from app.repositories.conversation_turns import ConversationTurnRepository
from app.repositories.patient_analyses import PatientAnalysisRepository
from app.repositories.patients import PatientRepository
from app.schemas.voice import ChatTurnResponse
from app.services.conversation_guardrails import ConversationGuardrailService
from app.services.eligibility import EligibilityService
from app.services.emergency_escalation import EmergencyEscalationService

logger = logging.getLogger(__name__)

CONVERSATION_PROMPT_VERSION = "voice_followup_v1"

CONVERSATION_SYSTEM_PROMPT = """You are CareMind AI, an educational wellness follow-up assistant.
Rules:
1. You are an AI prototype, NOT a human doctor or healthcare professional.
2. Understand Hindi, Hinglish (Hindi-English mix), and English naturally, and reply in the patient's preferred style.
3. Use ONLY the provided patient context, eligible care tips, and application capabilities.
4. Never invent patient history, diagnoses, medications, subscription prices, or WhatsApp/external actions.
5. Never recommend excluded care tips.
6. If information is missing, ask a brief clarifying question."""


class VoiceConversationService:
    def __init__(
        self,
        patient_repository: PatientRepository | None = None,
        analysis_repository: PatientAnalysisRepository | None = None,
        tip_repository: CareTipRepository | None = None,
        turn_repository: ConversationTurnRepository | None = None,
        eligibility_service: EligibilityService | None = None,
        emergency_service: EmergencyEscalationService | None = None,
        guardrail_service: ConversationGuardrailService | None = None,
        log_repository: AIOperationLogRepository | None = None,
    ):
        self.patient_repository = patient_repository or PatientRepository()
        self.analysis_repository = analysis_repository or PatientAnalysisRepository()
        self.tip_repository = tip_repository or CareTipRepository()
        self.turn_repository = turn_repository or ConversationTurnRepository()
        self.eligibility_service = eligibility_service or EligibilityService()
        self.emergency_service = emergency_service or EmergencyEscalationService()
        self.guardrail_service = guardrail_service or ConversationGuardrailService()
        self.log_repository = log_repository or AIOperationLogRepository()

    def get_history(self, db: Session, patient_id: str):
        patient = self.patient_repository.get(db, patient_id)
        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient profile not found",
            )
        return self.turn_repository.list_by_patient(db, patient_id)

    def _generate_with_gemini(
        self,
        *,
        system_instruction: str,
        prompt_text: str,
    ) -> tuple[str, int | None, int | None]:
        api_key = settings.gemini_api_key.strip()
        if not api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Gemini API key is not configured on the backend.",
            )
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=int(settings.gemini_timeout_seconds * 1000)
            ),
        )
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt_text,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.3,
            ),
        )
        reply = (getattr(response, "text", None) or "").strip()
        usage = getattr(response, "usage_metadata", None)
        in_tok = getattr(usage, "prompt_token_count", None) if usage else None
        out_tok = getattr(usage, "candidates_token_count", None) if usage else None
        return reply, in_tok, out_tok

    def handle_turn(
        self,
        db: Session,
        patient_id: str,
        *,
        message: str,
        language_hint: str = "hinglish",
    ) -> ChatTurnResponse:
        patient = self.patient_repository.get(db, patient_id)
        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient profile not found",
            )

        start = time.perf_counter()

        # 1. Deterministic emergency escalation BEFORE any LLM call
        emergency = self.emergency_service.check(message)
        if emergency.is_emergency and emergency.response_message:
            self.turn_repository.create(
                db,
                patient_id=patient.id,
                role="user",
                content=message,
                language_hint=language_hint,
                emergency_escalated=True,
            )
            self.turn_repository.create(
                db,
                patient_id=patient.id,
                role="assistant",
                content=emergency.response_message,
                language_hint=language_hint,
                emergency_escalated=True,
            )
            self._log(
                db,
                start=start,
                status_str="success",
                error_category="emergency_escalated",
                guardrail_passed=True,
            )
            return ChatTurnResponse(
                patient_id=patient.id,
                user_message=message,
                assistant_reply=emergency.response_message,
                emergency_escalated=True,
                matched_emergency_rules=emergency.matched_rules,
                tools_used=["emergency_escalation"],
                model_name="deterministic_rules",
                prompt_version=CONVERSATION_PROMPT_VERSION,
            )

        # 2. Controlled backend tool retrieval
        tools_used = ["get_patient_context", "get_eligible_care_tips", "get_app_capabilities"]
        latest_analysis = self.analysis_repository.get_latest_by_patient(db, patient.id)
        all_tips = self.tip_repository.list(db)
        eligible_tips = [
            {"title": t.title, "category": t.category, "description": t.description}
            for t in all_tips
            if self.eligibility_service.evaluate(patient, t).eligible
        ][:5]

        history = self.turn_repository.list_by_patient(db, patient.id, limit=10)
        history_text = "\n".join(f"{h.role}: {h.content}" for h in history)

        tool_context = {
            "patient_profile": {
                "display_name": patient.display_name,
                "age": patient.age,
                "language": patient.language,
                "conditions": patient.conditions,
                "preferences": patient.preferences,
                "fitness_goals": patient.fitness_goals,
                "medical_restrictions": patient.medical_restrictions,
            },
            "saved_analysis": latest_analysis.analysis if latest_analysis else None,
            "eligible_care_tips": eligible_tips,
            "app_capabilities": {
                "whatsapp_integration": False,
                "subscription_billing": False,
                "human_doctor": False,
            },
        }

        prompt_text = (
            f"Tool Context:\n{json.dumps(tool_context, ensure_ascii=False)}\n\n"
            f"Conversation History:\n{history_text or 'None'}\n\n"
            f"Patient Message ({language_hint}): {message}"
        )

        try:
            reply, in_tok, out_tok = self._generate_with_gemini(
                system_instruction=CONVERSATION_SYSTEM_PROMPT,
                prompt_text=prompt_text,
            )
        except HTTPException:
            self._log(db, start=start, status_str="failure", error_category="configuration_error")
            raise
        except genai_errors.APIError as exc:
            logger.warning("Gemini chat error (status=%s)", getattr(exc, "code", "unknown"))
            self._log(db, start=start, status_str="failure", error_category="api_error")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Voice assistant could not reach Gemini.",
            ) from exc
        except Exception as exc:
            logger.warning("Unexpected chat error: %s", type(exc).__name__)
            self._log(db, start=start, status_str="failure", error_category="internal_error")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to generate assistant reply.",
            ) from exc

        # 3. Deterministic conversation guardrails
        guardrail = self.guardrail_service.validate_reply(reply)
        if not guardrail.acceptable:
            self._log(
                db,
                start=start,
                status_str="failure",
                error_category="guardrail_rejected",
                in_tok=in_tok,
                out_tok=out_tok,
                guardrail_passed=False,
            )
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Assistant reply rejected by conversation guardrails.",
            )

        self.turn_repository.create(
            db,
            patient_id=patient.id,
            role="user",
            content=message,
            language_hint=language_hint,
        )
        self.turn_repository.create(
            db,
            patient_id=patient.id,
            role="assistant",
            content=reply,
            language_hint=language_hint,
        )
        self._log(
            db,
            start=start,
            status_str="success",
            in_tok=in_tok,
            out_tok=out_tok,
            guardrail_passed=True,
        )

        return ChatTurnResponse(
            patient_id=patient.id,
            user_message=message,
            assistant_reply=reply,
            emergency_escalated=False,
            matched_emergency_rules=[],
            tools_used=tools_used,
            model_name=settings.gemini_model,
            prompt_version=CONVERSATION_PROMPT_VERSION,
        )

    def _log(
        self,
        db: Session,
        *,
        start: float,
        status_str: str,
        error_category: str | None = None,
        in_tok: int | None = None,
        out_tok: int | None = None,
        guardrail_passed: bool | None = None,
    ) -> None:
        try:
            self.log_repository.create(
                db,
                operation_name="voice_conversation",
                model_name=settings.gemini_model,
                prompt_version=CONVERSATION_PROMPT_VERSION,
                duration_ms=int((time.perf_counter() - start) * 1000),
                status=status_str,
                error_category=error_category,
                input_tokens=in_tok,
                output_tokens=out_tok,
                guardrail_passed=guardrail_passed,
            )
        except Exception:
            db.rollback()
