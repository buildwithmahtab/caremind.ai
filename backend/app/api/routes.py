from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import TokenResponse, UserLoginRequest, UserRead, UserRegisterRequest
from app.schemas.care_tip import CareTipRead
from app.schemas.care_tip_embedding import (
    EmbeddingIndexResponse,
    RetrieveTipsRequest,
    RetrieveTipsResponse,
)
from app.schemas.evaluation import EvaluationRunRequest, EvaluationRunResponse
from app.schemas.llm_evaluation import LLMEvaluationResponse
from app.schemas.patient import PatientCreate, PatientRead, PatientUpdate
from app.schemas.patient_analysis import PatientAnalysisRead
from app.schemas.recommendation import RecommendTipsRequest, RecommendTipsResponse
from app.schemas.voice import (
    ChatTurnRequest,
    ChatTurnResponse,
    ConversationTurnRead,
    TranscriptionResponse,
)
from app.services.auth import (
    create_access_token,
    get_optional_user,
    hash_password,
    verify_password,
)
from app.services.care_tip_indexing import CareTipIndexingService
from app.services.care_tips import CareTipService
from app.services.evaluation import EvaluationService
from app.services.llm_evaluation import LLMEvaluationService
from app.services.observability import AIOperationSummary, ObservabilityService
from app.services.patient_analyses import PatientAnalysisService
from app.services.patients import PatientService
from app.services.rate_limit import ai_rate_limiter
from app.services.recommendation import RecommendationService
from app.services.semantic_retrieval import SemanticRetrievalService
from app.services.voice_conversation import VoiceConversationService
from app.services.voice_transcription import VoiceTranscriptionService

router = APIRouter()
patients = PatientService()
care_tips = CareTipService()
patient_analyses = PatientAnalysisService()
care_tip_indexing = CareTipIndexingService()
semantic_retrieval = SemanticRetrievalService()
recommendations = RecommendationService()
evaluation_service = EvaluationService()
llm_evaluation_service = LLMEvaluationService()
observability_service = ObservabilityService()
voice_transcription = VoiceTranscriptionService()
voice_conversation = VoiceConversationService()


def _assert_patient_access(patient, current_user: User | None) -> None:
    if patient.owner_id is not None:
        if current_user is None or patient.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this patient profile.",
            )


@router.get("/health", tags=["system"])
def health_check():
    return {"status": "ok", "service": "caremind-api"}


@router.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, tags=["auth"])
def register_user(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="Email is already registered.")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))


@router.post("/auth/login", response_model=TokenResponse, tags=["auth"])
def login_user(payload: UserLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))


@router.get("/auth/me", response_model=UserRead, tags=["auth"])
def get_me(current_user: User | None = Depends(get_optional_user)):
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return current_user


@router.get("/patients", response_model=list[PatientRead], tags=["patients"])
def list_patients(
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    rows = patients.list(db)
    if current_user is not None:
        return [p for p in rows if p.owner_id is None or p.owner_id == current_user.id]
    return [p for p in rows if p.owner_id is None]


@router.post("/patients", response_model=PatientRead, status_code=status.HTTP_201_CREATED, tags=["patients"])
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    created = patients.create(db, payload)
    if current_user is not None:
        created.owner_id = current_user.id
        db.commit()
        db.refresh(created)
    return created


@router.get("/patients/{patient_id}", response_model=PatientRead, tags=["patients"])
def get_patient(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    patient = patients.get(db, patient_id)
    _assert_patient_access(patient, current_user)
    return patient


@router.patch("/patients/{patient_id}", response_model=PatientRead, tags=["patients"])
def update_patient(patient_id: str, payload: PatientUpdate, db: Session = Depends(get_db)):
    return patients.update(db, patient_id, payload)


@router.delete("/patients/{patient_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["patients"])
def delete_patient(patient_id: str, db: Session = Depends(get_db)):
    patients.delete(db, patient_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/patients/{patient_id}/analyze", response_model=PatientAnalysisRead, tags=["patients"])
def analyze_patient_profile(
    patient_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    ai_rate_limiter.check(request)
    _assert_patient_access(patients.get(db, patient_id), current_user)
    return patient_analyses.analyze(db, patient_id)


@router.get("/patients/{patient_id}/analysis", response_model=PatientAnalysisRead, tags=["patients"])
def get_latest_patient_analysis(patient_id: str, db: Session = Depends(get_db)):
    return patient_analyses.get_latest(db, patient_id)


@router.get("/care-tips", response_model=list[CareTipRead], tags=["care tips"])
def list_care_tips(category: str | None = Query(default=None, min_length=2, max_length=60), db: Session = Depends(get_db)):
    return care_tips.list(db, category)


@router.get("/care-tips/{tip_id}", response_model=CareTipRead, tags=["care tips"])
def get_care_tip(tip_id: str, db: Session = Depends(get_db)):
    tip = care_tips.get(db, tip_id)
    if tip is None:
        raise HTTPException(status_code=404, detail="Care tip not found")
    return tip


@router.post("/care-tips/index-embeddings", response_model=EmbeddingIndexResponse, tags=["care tips"])
def index_care_tip_embeddings(db: Session = Depends(get_db)):
    return care_tip_indexing.index_all(db)


@router.post("/patients/{patient_id}/retrieve-tips", response_model=RetrieveTipsResponse, tags=["patients"])
def retrieve_relevant_care_tips(
    patient_id: str,
    payload: RetrieveTipsRequest | None = None,
    db: Session = Depends(get_db),
):
    top_k = payload.top_k if payload is not None else 5
    return semantic_retrieval.retrieve_tips(db, patient_id, top_k=top_k)


@router.post("/patients/{patient_id}/recommend", response_model=RecommendTipsResponse, tags=["patients"])
def recommend_care_tips(
    patient_id: str,
    payload: RecommendTipsRequest | None = None,
    db: Session = Depends(get_db),
):
    top_k = payload.top_k if payload is not None else 5
    pool_size = payload.candidate_pool_size if payload is not None else 10
    return recommendations.recommend(
        db,
        patient_id,
        top_k=top_k,
        candidate_pool_size=pool_size,
    )


@router.post("/evaluation/run", response_model=EvaluationRunResponse, tags=["evaluation"])
def run_offline_evaluation(
    payload: EvaluationRunRequest | None = None,
    db: Session = Depends(get_db),
):
    k = payload.k if payload is not None else 5
    seed = payload.random_seed if payload is not None else 42
    return evaluation_service.run(db, k=k, random_seed=seed)


@router.post("/evaluation/llm-run", response_model=LLMEvaluationResponse, tags=["evaluation"])
def run_llm_evaluation():
    return llm_evaluation_service.run()


@router.get("/observability/summary", response_model=AIOperationSummary, tags=["observability"])
def get_observability_summary(db: Session = Depends(get_db)):
    return observability_service.get_summary(db)


@router.post("/voice/transcribe", response_model=TranscriptionResponse, tags=["voice"])
async def transcribe_voice(
    audio: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    audio_bytes = await audio.read()
    mime_type = audio.content_type or "audio/webm"
    transcript, model_name = voice_transcription.transcribe(
        db,
        audio_bytes=audio_bytes,
        mime_type=mime_type,
    )
    return TranscriptionResponse(transcript=transcript, model_name=model_name)


@router.post("/patients/{patient_id}/chat", response_model=ChatTurnResponse, tags=["voice"])
def chat_with_patient_assistant(
    patient_id: str,
    payload: ChatTurnRequest,
    db: Session = Depends(get_db),
):
    return voice_conversation.handle_turn(
        db,
        patient_id,
        message=payload.message,
        language_hint=payload.language_hint,
    )


@router.get("/patients/{patient_id}/chat/history", response_model=list[ConversationTurnRead], tags=["voice"])
def get_patient_chat_history(patient_id: str, db: Session = Depends(get_db)):
    return voice_conversation.get_history(db, patient_id)
