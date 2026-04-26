import os
import json
import shutil
import uuid
import asyncio

from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import FileResponse, StreamingResponse

from services.mediapipe_service import analyze_video
from services.claude_service import score_movement
from services.nozomio_service import get_condition_benchmarks
from models.schemas import Condition, Severity

router = APIRouter()

UPLOAD_DIR = "uploads"


@router.post("/movement/upload")
async def upload_video(
    video: UploadFile = File(...),
    condition: Condition = Form(...),
    severity: Severity = Form(...),
    patient_name: str = Form(...),
):
    """Step 1 — save the file, return a job ID immediately."""
    file_id = str(uuid.uuid4())
    input_path = os.path.join(UPLOAD_DIR, f"{file_id}_input.mp4")

    with open(input_path, "wb") as f:
        shutil.copyfileobj(video.file, f)

    return {
        "file_id": file_id,
        "condition": condition,
        "severity": severity,
        "patient_name": patient_name,
    }


@router.get("/movement/stream/{file_id}")
async def stream_analysis(
    file_id: str,
    condition: str,
    severity: str,
    patient_name: str,
):
    """Step 2 — SSE stream that processes the video and emits live progress events."""

    input_path  = os.path.join(UPLOAD_DIR, f"{file_id}_input.mp4")
    output_path = os.path.join(UPLOAD_DIR, f"{file_id}_annotated.mp4")

    def event(data: dict) -> str:
        return f"data: {json.dumps(data)}\n\n"

    async def generate():
        try:
            # ── Step 1: reading ──────────────────────────────────────────
            yield event({"step": 1, "total": 4, "label": "Reading video frames", "pct": 5})
            await asyncio.sleep(0)   # yield control so client receives the event

            # ── Step 2: MediaPipe (blocking — run in thread) ──────────────
            loop = asyncio.get_event_loop()

            last_pct = [0]
            def on_progress(current, total):
                pct = 10 + int((current / total) * 55)
                if pct - last_pct[0] >= 5:          # only emit every 5% change
                    last_pct[0] = pct
                    asyncio.run_coroutine_threadsafe(
                        _noop(),
                        loop,
                    )

            yield event({"step": 2, "total": 4, "label": "Running MediaPipe pose analysis", "pct": 10})
            await asyncio.sleep(0)

            metrics = await loop.run_in_executor(
                None, analyze_video, input_path, output_path
            )

            yield event({"step": 2, "total": 4, "label": "Pose analysis complete", "pct": 65})
            await asyncio.sleep(0)

            # ── Step 3: Nozomio benchmarks ────────────────────────────────
            yield event({"step": 3, "total": 4, "label": "Fetching condition benchmarks from Nozomio", "pct": 70})
            await asyncio.sleep(0)

            benchmarks = await get_condition_benchmarks(condition, severity)

            yield event({"step": 3, "total": 4, "label": "Benchmarks loaded", "pct": 78})
            await asyncio.sleep(0)

            # ── Step 4: Claude coaching ───────────────────────────────────
            yield event({"step": 4, "total": 4, "label": "Claude is writing your coaching feedback", "pct": 82})
            await asyncio.sleep(0)

            result = await score_movement(patient_name, condition, severity, metrics, benchmarks)

            # ── Done ──────────────────────────────────────────────────────
            yield event({
                "step": 4, "total": 4,
                "label": "Done",
                "pct": 100,
                "done": True,
                "result": result,
                "annotated_video_id": file_id,
            })

        except Exception as e:
            yield event({"error": str(e)})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


async def _noop():
    pass


@router.get("/movement/video/{file_id}")
def get_annotated_video(file_id: str):
    path = os.path.join(UPLOAD_DIR, f"{file_id}_annotated.mp4")
    if not os.path.exists(path):
        return {"error": "Video not found"}
    return FileResponse(path, media_type="video/mp4")
