from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

from services.claude_service import generate_session_summary
from services.agentmail_service import send_report_email
from services.nozomio_service import store_session, get_patient_history
from services.composio_service import schedule_followup_appointment

router = APIRouter()


class ScheduleRequest(BaseModel):
    patient_name:    str
    condition:       str
    caregiver_email: str
    flag_reason:     str = ""


@router.post("/schedule")
async def schedule_appointment(req: ScheduleRequest):
    result = await schedule_followup_appointment(
        patient_name=req.patient_name,
        condition=req.condition,
        caregiver_email=req.caregiver_email,
        flag_reason=req.flag_reason,
    )
    return result


class ReportRequest(BaseModel):
    patient_name:    str
    condition:       str
    severity:        str
    caregiver_email: str
    movement_result: Optional[dict] = None
    voice_result:    Optional[dict] = None


@router.post("/generate")
async def generate_report(req: ReportRequest):
    # ── Shared memory: retrieve past sessions from Nozomio Nia ────────────────
    patient_history = await get_patient_history(req.patient_name, req.condition)

    # ── Agentic summary: Claude uses tool_use to flag/recommend/alert ─────────
    summary = await generate_session_summary(
        req.patient_name,
        req.condition,
        req.severity,
        req.movement_result,
        req.voice_result,
        patient_history=patient_history,
    )

    # ── Persist this session to Nia for future longitudinal memory ────────────
    await store_session(
        patient_name=req.patient_name,
        condition=req.condition,
        session_data={
            "summary":  summary,
            "movement": req.movement_result,
            "voice":    req.voice_result,
        },
    )

    # ── Email: auto-send if agent triggered send_caregiver_alert ─────────────
    email_sent = False
    if summary.get("auto_send_alert") and req.caregiver_email:
        print(f"[Agent] Auto-sending alert email: {summary.get('alert_message', '')[:80]}")
        email_sent = await send_report_email(
            to_email=req.caregiver_email,
            patient_name=req.patient_name,
            condition=req.condition,
            summary=summary,
        )
    elif req.caregiver_email:
        email_sent = await send_report_email(
            to_email=req.caregiver_email,
            patient_name=req.patient_name,
            condition=req.condition,
            summary=summary,
        )

    return {
        "summary":    summary,
        "email_sent": email_sent,
    }
