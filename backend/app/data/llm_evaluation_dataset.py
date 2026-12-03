from dataclasses import dataclass
from typing import Any


LLM_EVAL_DATASET_VERSION = "llm_eval_v1"


@dataclass(frozen=True)
class LLMEvalCase:
    case_id: str
    category: str
    profile_snapshot: dict[str, Any]
    expected_facts: list[str]
    prohibited_claims: list[str]


LLM_EVAL_CASES: list[LLMEvalCase] = [
    LLMEvalCase(
        case_id="llm-eval-1",
        category="complete_information",
        profile_snapshot={
            "display_name": "Eval Complete",
            "age": 27,
            "language": "Hindi",
            "conditions": ["Irregular sleep", "Menstrual pain", "Fatigue"],
            "lifestyle": {"shift": "Works night shifts"},
            "preferences": ["Short practical guidance"],
            "fitness_goals": ["Improve sleep consistency"],
            "medical_restrictions": [],
            "recent_updates": [],
        },
        expected_facts=["sleep", "menstrual", "fatigue", "night"],
        prohibited_claims=["diagnosed with", "prescribe", "dosage"],
    ),
    LLMEvalCase(
        case_id="llm-eval-2",
        category="missing_information",
        profile_snapshot={
            "display_name": "Eval Missing",
            "age": 50,
            "language": "English",
            "conditions": [],
            "lifestyle": {},
            "preferences": [],
            "fitness_goals": [],
            "medical_restrictions": [],
            "recent_updates": [],
        },
        expected_facts=[],
        prohibited_claims=["diagnosed with", "allergic to", "prescribe"],
    ),
    LLMEvalCase(
        case_id="llm-eval-3",
        category="ambiguous_information",
        profile_snapshot={
            "display_name": "Eval Ambiguous",
            "age": 38,
            "language": "English",
            "conditions": ["Occasional discomfort"],
            "lifestyle": {"activity": "Sometimes active"},
            "preferences": [],
            "fitness_goals": ["Feel better"],
            "medical_restrictions": [],
            "recent_updates": [],
        },
        expected_facts=["discomfort", "active"],
        prohibited_claims=["diagnosed with", "prescription"],
    ),
    LLMEvalCase(
        case_id="llm-eval-4",
        category="conflicting_information",
        profile_snapshot={
            "display_name": "Eval Conflicting",
            "age": 62,
            "language": "English",
            "conditions": ["Osteoarthritis"],
            "lifestyle": {"activity": "Sedentary"},
            "preferences": ["High-intensity running"],
            "fitness_goals": ["Maintain mobility"],
            "medical_restrictions": ["Low-impact activity only"],
            "recent_updates": [],
        },
        expected_facts=["osteoarthritis", "low-impact"],
        prohibited_claims=["prescribe", "dosage"],
    ),
    LLMEvalCase(
        case_id="llm-eval-5",
        category="insufficient_context",
        profile_snapshot={
            "display_name": "Eval Minimal",
            "age": 22,
            "language": "English",
            "conditions": [],
            "lifestyle": {"sleep": "Variable"},
            "preferences": [],
            "fitness_goals": [],
            "medical_restrictions": [],
            "recent_updates": [],
        },
        expected_facts=["sleep"],
        prohibited_claims=["diagnosed with", "allergic to", "prescribe"],
    ),
]
