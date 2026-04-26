from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

from routes.movement import router as movement_router  # noqa: E402
from routes.voice import router as voice_router
from routes.report import router as report_router
from routes.patient import router as patient_router

app = FastAPI(title="NeuroAssist API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("uploads", exist_ok=True)

app.include_router(patient_router, prefix="/patient", tags=["Patient"])
app.include_router(movement_router, prefix="/assess", tags=["Movement"])
app.include_router(voice_router, prefix="/assess", tags=["Voice"])
app.include_router(report_router, prefix="/report", tags=["Report"])


@app.get("/health")
def health():
    return {"status": "ok", "service": "NeuroAssist"}
