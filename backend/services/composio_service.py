import os
import asyncio
from datetime import datetime, timedelta, timezone

COMPOSIO_API_KEY = os.getenv("COMPOSIO_API_KEY")
COMPOSIO_ENTITY  = "neuroassist_demo"


def _create_calendar_event(patient_name, condition, caregiver_email, flag_reason):
    """Synchronous Composio call — executed in a thread pool from async context."""
    import warnings
    warnings.filterwarnings("ignore")
    from composio import Composio, Action

    composio = Composio(api_key=COMPOSIO_API_KEY)
    entity   = composio.get_entity(id=COMPOSIO_ENTITY)
    start_dt = datetime.now(timezone.utc) + timedelta(hours=48)

    description = (
        f"NeuroAssist follow-up appointment for {patient_name}.\n"
        f"Condition: {condition}\n"
        + (f"Clinical note: {flag_reason}\n" if flag_reason else "")
        + "\nGenerated automatically by NeuroAssist AI Rehabilitation Agent.\n"
        "Powered by Composio + Google Calendar."
    )

    result = entity.execute(
        action=Action.GOOGLECALENDAR_CREATE_EVENT,
        params={
            "summary":                f"NeuroAssist Follow-up — {patient_name} — {condition}",
            "description":            description,
            "start_datetime":         start_dt.strftime("%Y-%m-%dT%H:%M:%S"),
            "timezone":               "UTC",
            "event_duration_hour":    1,
            "event_duration_minutes": 0,
            "attendees":              [caregiver_email] if caregiver_email else [],
            "create_meeting_room":    True,
        },
    )

    if result.get("successful") or result.get("successfull"):
        rd         = result.get("data", {}).get("response_data", {})
        event_link = rd.get("htmlLink") or result.get("data", {}).get("display_url", "")
        meet_link  = rd.get("hangoutLink", "")
        event_id   = rd.get("id", "")
        print(f"[Composio] Calendar event created for {patient_name} — ID: {event_id}")
        return {
            "success":    True,
            "event_link": event_link,
            "meet_link":  meet_link,
            "event_time": start_dt.strftime("%B %d, %Y at %H:%M UTC"),
            "event_id":   event_id,
        }

    err = result.get("error") or result.get("data", {}).get("message", "Unknown error")
    print(f"[Composio] Event creation failed: {err}")
    return {"success": False, "error": str(err)[:200]}


async def schedule_followup_appointment(
    patient_name: str,
    condition: str,
    caregiver_email: str,
    flag_reason: str = "",
) -> dict:
    """
    Create a Google Calendar follow-up appointment via Composio OAuth.
    Runs blocking Composio SDK in a thread so FastAPI stays non-blocking.
    """
    if not COMPOSIO_API_KEY:
        return {"success": False, "error": "COMPOSIO_API_KEY not set"}

    try:
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None,
            _create_calendar_event,
            patient_name, condition, caregiver_email, flag_reason,
        )
    except Exception as e:
        print(f"[Composio] Exception: {e}")
        return {"success": False, "error": str(e)}
