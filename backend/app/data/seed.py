from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.care_tip import CareTip
from app.models.patient import Patient


PATIENTS = [
    dict(display_name="Alex Morgan", age=42, language="English", conditions=["Type 2 diabetes", "Hypertension"], lifestyle={"activity": "Light activity", "sleep": "6–7 hours", "diet": "Mostly home-cooked"}, preferences=["Short practical guidance", "Walking"], fitness_goals=["Build a consistent walking routine"], medical_restrictions=["Avoid high-impact exercise"], recent_updates=["Prefers morning activity"]),
    dict(display_name="Samira Patel", age=67, language="English", conditions=["Osteoarthritis", "High cholesterol"], lifestyle={"activity": "Moderately active", "sleep": "7–8 hours", "diet": "Vegetarian"}, preferences=["Gentle movement", "Plant-forward meals"], fitness_goals=["Maintain mobility"], medical_restrictions=["Low-impact activity only"], recent_updates=["Enjoys chair-based exercises"]),
    dict(display_name="Jordan Lee", age=29, language="English", conditions=["Asthma"], lifestyle={"activity": "Active", "sleep": "Variable", "diet": "No stated preference"}, preferences=["Concise checklists", "Outdoor activity"], fitness_goals=["Improve exercise consistency"], medical_restrictions=["Follow personal asthma action plan"], recent_updates=["Wants to build a steady sleep schedule"]),
]

TIP_ROWS = [
    ("Build a steady walking habit", "Start with a comfortable 10-minute walk and add time gradually when it feels manageable.", "Movement", ["walking", "routine"], ["Type 2 diabetes", "Hypertension"], ["acute injury"]),
    ("Make movement part of your day", "Short activity breaks can make it easier to reach a regular movement routine.", "Movement", ["activity", "habits"], [], []),
    ("Try seated mobility breaks", "Gentle seated ankle circles and shoulder rolls can break up long periods of sitting.", "Movement", ["mobility", "low impact"], ["Osteoarthritis"], ["follow clinician restrictions"]),
    ("Warm up before activity", "Begin activity at an easy pace and allow a few minutes for your body to warm up.", "Movement", ["warm-up", "exercise"], [], []),
    ("Choose comfortable footwear", "Supportive, well-fitting shoes can make everyday walking more comfortable.", "Movement", ["walking", "comfort"], [], []),
    ("Keep activity gradual", "Increase duration or intensity in small steps and pause if you feel unwell.", "Movement", ["pacing", "safety"], [], ["pain during activity"]),
    ("Add balance practice safely", "Use a stable counter for support when practicing simple balance movements.", "Movement", ["balance", "safety"], [], ["fall risk without support"]),
    ("Plan a movement reminder", "Pair a short stretch break with an existing daily routine, such as after lunch.", "Movement", ["reminder", "habits"], [], []),
    ("Build a colorful plate", "Include a variety of vegetables and other foods that fit your preferences.", "Nutrition", ["vegetables", "balanced meals"], [], []),
    ("Make water easy to reach", "Keep water nearby during the day and drink according to your care team's guidance.", "Hydration", ["water", "routine"], [], ["fluid restriction"]),
    ("Plan simple meals ahead", "Writing a short meal plan can make shopping and weekday meals feel more manageable.", "Nutrition", ["planning", "habits"], [], []),
    ("Notice serving sizes", "Nutrition labels can help you compare serving sizes and nutrients across similar foods.", "Nutrition", ["labels", "awareness"], [], []),
    ("Choose fiber-rich foods", "Beans, lentils, vegetables, fruits, and whole grains are common sources of dietary fiber.", "Nutrition", ["fiber", "food"], [], ["individual dietary restrictions"]),
    ("Make breakfast convenient", "Prepare a simple breakfast option the evening before if mornings feel rushed.", "Nutrition", ["breakfast", "planning"], [], []),
    ("Keep a regular sleep window", "A consistent bedtime and wake time can support a predictable sleep routine.", "Sleep", ["sleep", "routine"], [], []),
    ("Create a wind-down cue", "Try a quiet, repeatable activity before bed, such as reading or gentle breathing.", "Sleep", ["wind-down", "relaxation"], [], []),
    ("Reduce late-day caffeine", "If caffeine affects your sleep, consider avoiding it later in the day.", "Sleep", ["caffeine", "sleep"], [], []),
    ("Practice a brief breathing pause", "A slow, comfortable breathing pause can be a calming moment during a busy day.", "Wellbeing", ["breathing", "mindfulness"], ["Asthma"], ["breathing discomfort"]),
    ("Stay connected with others", "A brief check-in with someone you trust can support a sense of connection.", "Wellbeing", ["connection", "support"], [], []),
    ("Prepare questions for appointments", "Writing down questions before a visit can help you make the most of your time with a clinician.", "Care planning", ["appointments", "communication"], [], []),
    ("Keep health notes together", "Store your questions and personal health notes in one place that is easy for you to access.", "Care planning", ["organization", "notes"], [], []),
    ("Follow your personal care plan", "Use the instructions you received from your healthcare professional for your individual care needs.", "Care planning", ["care plan", "clinician"], [], []),
]


def seed_database(db: Session) -> None:
    if not db.scalar(select(Patient.id).limit(1)):
        db.add_all(Patient(**patient) for patient in PATIENTS)
    if not db.scalar(select(CareTip.id).limit(1)):
        db.add_all(CareTip(title=title, description=description, category=category, tags=tags,
                           target_conditions=conditions, contraindications=contraindications,
                           content_status="demo", language="English", is_demo=True)
                    for title, description, category, tags, conditions, contraindications in TIP_ROWS)
    else:
        # Earlier local prototypes used "reviewed" for these same synthetic tips.
        for tip in db.scalars(select(CareTip).where(CareTip.is_demo.is_(True))).all():
            if tip.content_status == "reviewed":
                tip.content_status = "demo"
    db.commit()
