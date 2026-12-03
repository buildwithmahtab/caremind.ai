from dataclasses import dataclass


EVALUATION_DATASET_VERSION = "eval_dataset_v1"


@dataclass(frozen=True)
class EvaluationCase:
    case_id: str
    display_name: str
    age: int
    language: str
    conditions: list[str]
    lifestyle: dict[str, str]
    preferences: list[str]
    fitness_goals: list[str]
    medical_restrictions: list[str]
    # Manually authored synthetic relevance grades keyed by CareTip.title
    # (demonstration assumptions only, NOT clinical truth).
    relevance_by_title: dict[str, float]


EVALUATION_CASES: list[EvaluationCase] = [
    EvaluationCase(
        case_id="eval-case-1",
        display_name="Eval Patient A (Walking & Diabetes)",
        age=44,
        language="English",
        conditions=["Type 2 diabetes", "Hypertension"],
        lifestyle={"activity": "Light activity", "sleep": "6-7 hours"},
        preferences=["Walking", "Short practical guidance"],
        fitness_goals=["Build a consistent walking routine"],
        medical_restrictions=["Avoid high-impact exercise"],
        relevance_by_title={
            "Build a steady walking habit": 2.0,
            "Choose comfortable footwear": 1.0,
            "Make movement part of your day": 1.0,
            "Keep activity gradual": 1.0,
        },
    ),
    EvaluationCase(
        case_id="eval-case-2",
        display_name="Eval Patient B (Osteoarthritis & Mobility)",
        age=68,
        language="English",
        conditions=["Osteoarthritis"],
        lifestyle={"activity": "Sedentary", "sleep": "7 hours"},
        preferences=["Gentle movement"],
        fitness_goals=["Maintain mobility"],
        medical_restrictions=["Low-impact activity only"],
        relevance_by_title={
            "Try seated mobility breaks": 2.0,
            "Warm up before activity": 1.0,
            "Add balance practice safely": 1.0,
        },
    ),
    EvaluationCase(
        case_id="eval-case-3",
        display_name="Eval Patient C (Sleep & Incomplete Restrictions)",
        age=31,
        language="English",
        conditions=[],
        lifestyle={"activity": "Moderate", "sleep": "Irregular"},
        preferences=["Concise checklists"],
        fitness_goals=[],
        medical_restrictions=[],
        relevance_by_title={
            "Keep a regular sleep window": 2.0,
            "Create a wind-down cue": 2.0,
            "Reduce late-day caffeine": 1.0,
        },
    ),
    EvaluationCase(
        case_id="eval-case-4",
        display_name="Eval Patient D (Asthma & Fluid Restriction)",
        age=36,
        language="English",
        conditions=["Asthma"],
        lifestyle={"activity": "Active"},
        preferences=["Outdoor activity"],
        fitness_goals=["Improve exercise consistency"],
        medical_restrictions=["fluid restriction"],
        relevance_by_title={
            "Practice a brief breathing pause": 2.0,
            "Warm up before activity": 1.0,
            "Keep activity gradual": 1.0,
        },
    ),
]
