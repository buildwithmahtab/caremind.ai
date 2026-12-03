from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app import models  # noqa: F401 - imports register tables with SQLAlchemy
from app.api.routes import router
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.data.seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
    yield


origins = [o.strip() for o in settings.frontend_origin.split(",") if o.strip()]
app = FastAPI(title=settings.app_name, version="0.9.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(router, prefix="/api/v1")
