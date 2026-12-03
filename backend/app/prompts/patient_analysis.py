import json
from typing import Any

PROMPT_VERSION = "patient_profile_analysis_v1"

SYSTEM_INSTRUCTIONS = """You are a patient-profile information extraction assistant.

Your task is to identify relevant personalization signals from the provided patient profile.

Rules:
1. Use only information explicitly supported by the profile.
2. Do not invent patient information.
3. Do not diagnose medical conditions.
4. Do not prescribe medication or treatment.
5. Do not infer missing medical history.
6. Distinguish explicitly documented facts from interpretations.
7. Preserve relevant patient preferences and lifestyle factors.
8. If information is insufficient, report that uncertainty.
9. Do not treat an empty field as a negative medical finding.
10. Return only the requested structured information."""


def build_patient_profile_prompt(profile_snapshot: dict[str, Any]) -> str:
    """Format the synthetic patient profile snapshot into the user prompt."""
    return (
        "Analyze the following synthetic patient profile and extract structured "
        "personalization signals. Every extracted insight must include supporting "
        "evidence directly from the profile.\n\n"
        f"Patient Profile JSON:\n{json.dumps(profile_snapshot, indent=2, ensure_ascii=False)}"
    )
