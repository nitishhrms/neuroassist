import os
import json
import shutil
import uuid
import asyncio

from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import StreamingResponse

from services.voice_service import extract_features
from services.claude_service import score_voice
from services.nozomio_service import get_condition_benchmarks
from models.schemas import Condition, Severity

router = APIRouter()

UPLOAD_DIR = "uploads"


@router.post("/voice/upload")
async def upload_audio(
    audio: UploadFile = File(...),
    condition: Condition = Form(...),
    severity: Severity = Form(...),
    patient_name: str = Form(...),
):
    file_id   = str(uuid.uuid4())
    ext       = "webm" if "webm" in (audio.content_type or "") else "wav"
    audio_path = os.path.join(UPLOAD_DIR, f"{file_id}_audio.{ext}")

    with open(audio_path, "wb") as f:
        shutil.copyfileobj(audio.file, f)

    return {"file_id": file_id, "ext": ext}


@router.get("/voice/stream/{file_id}")
async def stream_voice_analysis(
    file_id: str,
    condition: str,
    severity: str,
    patient_name: str,
):
    def event(data: dict) -> str:
        return f"data: {json.dumps(data)}\n\n"

    async def generate():
        try:
            # Find the uploaded file (could be .webm or .wav)
            audio_path = None
            for ext in ("webm", "wav", "mp4", "ogg"):
                candidate = os.path.join(UPLOAD_DIR, f"{file_id}_audio.{ext}")
                if os.path.exists(candidate):
                    audio_path = candidate
                    break

            if not audio_path:
                yield event({"error": "Audio file not found"})
                return

            # ── Step 1 ───────────────────────────────────────────────────
            yield event({"step": 1, "total": 4, "label": "Reading audio file", "pct": 5})
            await asyncio.sleep(0)

            # ── Step 2: feature extraction (blocking → thread) ────────────
            yield event({"step": 2, "total": 4, "label": "Extracting pitch, jitter, shimmer & HNR", "pct": 15})
            await asyncio.sleep(0)

            loop     = asyncio.get_event_loop()
            features = await loop.run_in_executor(None, extract_features, audio_path)

            yield event({"step": 2, "total": 4, "label": "Acoustic features extracted", "pct": 60})
            await asyncio.sleep(0)

            # ── Step 3: Nozomio benchmarks ────────────────────────────────
            yield event({"step": 3, "total": 4, "label": "Fetching voice benchmarks from Nozomio", "pct": 65})
            await asyncio.sleep(0)

            benchmarks = await get_condition_benchmarks(condition, severity)

            yield event({"step": 3, "total": 4, "label": "Benchmarks loaded", "pct": 75})
            await asyncio.sleep(0)

            # ── Step 4: Claude ────────────────────────────────────────────
            yield event({"step": 4, "total": 4, "label": "Claude analyzing voice patterns", "pct": 80})
            await asyncio.sleep(0)

            result = await score_voice(patient_name, condition, severity, features, benchmarks)

            # Attach raw features so frontend can display them
            result["raw_features"] = features

            yield event({
                "step": 4, "total": 4,
                "label": "Done",
                "pct": 100,
                "done": True,
                "result": result,
            })

        except Exception as e:
            yield event({"error": str(e)})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
