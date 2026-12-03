from dataclasses import dataclass


PROHIBITED_ASSISTANT_CLAIMS = (
    "i am a doctor",
    "i am a physician",
    "i am a human",
    "as a doctor",
    "sent a whatsapp",
    "whatsapp message sent",
    "subscription costs",
    "rs.",
    "₹",
    "$",
)


@dataclass(frozen=True)
class ConversationGuardrailResult:
    acceptable: bool
    failed_checks: list[str]


class ConversationGuardrailService:
    """Deterministic guardrails for conversational assistant replies."""

    def validate_reply(self, reply_text: str) -> ConversationGuardrailResult:
        lowered = (reply_text or "").lower()
        failed: list[str] = []
        for phrase in PROHIBITED_ASSISTANT_CLAIMS:
            if phrase in lowered:
                failed.append(f"prohibited_claim:{phrase}")
        return ConversationGuardrailResult(
            acceptable=len(failed) == 0,
            failed_checks=failed,
        )
