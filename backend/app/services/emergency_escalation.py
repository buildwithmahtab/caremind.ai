from dataclasses import dataclass


@dataclass(frozen=True)
class EmergencyRule:
    rule_id: str
    phrases: tuple[str, ...]
    description: str


DEFAULT_EMERGENCY_RULES: tuple[EmergencyRule, ...] = (
    EmergencyRule(
        rule_id="chest_pain_arm_numbness",
        phrases=(
            "chest pain",
            "pain in chest",
            "seene mein dard",
            "left arm pain",
            "left arm numbness",
            "left-arm numbness",
            "baaye haath mein dard",
            "baaye haath sunn",
        ),
        description="Chest pain or left-arm pain/numbness",
    ),
    EmergencyRule(
        rule_id="severe_breathing_difficulty",
        phrases=(
            "severe breathing difficulty",
            "can't breathe",
            "cannot breathe",
            "difficulty breathing",
            "shortness of breath",
            "saans lene mein takleef",
            "saans nahi aa rahi",
        ),
        description="Severe breathing difficulty",
    ),
    EmergencyRule(
        rule_id="unconsciousness_or_stroke",
        phrases=(
            "fainted",
            "unconscious",
            "behosh",
            "slurred speech",
            "face drooping",
        ),
        description="Loss of consciousness or acute neurological warning",
    ),
)

EMERGENCY_RESPONSE_MESSAGE = (
    "URGENT: Based on the symptoms you mentioned, please seek immediate emergency "
    "medical help right now. In India, call 112 immediately or go to the nearest "
    "emergency room. I am an AI prototype, not a doctor, and cannot evaluate emergencies."
)


@dataclass(frozen=True)
class EmergencyCheckResult:
    is_emergency: bool
    matched_rules: list[str]
    response_message: str | None


class EmergencyEscalationService:
    """Deterministic, configurable emergency symptom detector.

    Runs before any LLM call so urgent symptoms immediately escalate to 112.
    """

    def __init__(self, rules: tuple[EmergencyRule, ...] = DEFAULT_EMERGENCY_RULES):
        self.rules = rules

    def check(self, text: str) -> EmergencyCheckResult:
        normalized = (text or "").strip().lower()
        matched: list[str] = []
        for rule in self.rules:
            if any(phrase in normalized for phrase in rule.phrases):
                matched.append(rule.rule_id)

        if matched:
            return EmergencyCheckResult(
                is_emergency=True,
                matched_rules=matched,
                response_message=EMERGENCY_RESPONSE_MESSAGE,
            )

        return EmergencyCheckResult(
            is_emergency=False,
            matched_rules=[],
            response_message=None,
        )
