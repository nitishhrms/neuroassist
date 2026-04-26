import os
import httpx

NIA_API_KEY  = os.getenv("NOZOMIO_API_KEY")   # nk_... key from .env
NIA_BASE_URL = "https://apigcp.trynia.ai/v2"


async def get_condition_benchmarks(condition: str, severity: str) -> dict:
    """
    Returns numeric benchmarks (always available via local data) enriched
    with clinical context fetched live from Nia (Nozomio's semantic search API).
    """
    benchmarks = _local_benchmarks(condition, severity)
    nia_text   = await _query_nia(condition, severity)
    if nia_text:
        benchmarks["nia_clinical_context"] = nia_text
    return benchmarks


async def _query_nia(condition: str, severity: str) -> str | None:
    """
    Queries Nozomio's Nia API for real-time physiotherapy & voice therapy
    protocols for this condition/severity. Returns plain-text context or None.
    """
    if not NIA_API_KEY:
        return None

    query = (
        f"Physiotherapy exercise protocols and clinical benchmarks for "
        f"{severity} {condition}. Include movement targets, tremor thresholds, "
        f"range of motion, symmetry goals, and speech/voice therapy exercises."
    )

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{NIA_BASE_URL}/search",
                headers={
                    "Authorization": f"Bearer {NIA_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "mode": "universal",
                    "query": query,
                },
                timeout=15.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                # Nia may return content under different keys depending on mode
                text = (
                    data.get("content")
                    or data.get("answer")
                    or data.get("response")
                    or (data.get("results") or [{}])[0].get("content")
                )
                if text and len(str(text)) > 40:
                    print(f"Nia context fetched for {condition} ({severity}): {len(str(text))} chars")
                    return str(text)[:1200]
            else:
                print(f"Nia API returned {resp.status_code}: {resp.text[:200]}")
    except Exception as e:
        print(f"Nia query error: {e}")

    return None


async def get_patient_history(patient_name: str, condition: str) -> str | None:
    """
    Query Nia for this patient's previously stored sessions (shared memory).
    Returns a plain-text summary of past scores, or None if no history found.
    """
    if not NIA_API_KEY:
        return None

    query = f"NeuroAssist session history for patient {patient_name} with {condition}"

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{NIA_BASE_URL}/search",
                headers={
                    "Authorization": f"Bearer {NIA_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={"mode": "universal", "query": query},
                timeout=12.0,
            )
            if resp.status_code == 200:
                data  = resp.json()
                text  = (
                    data.get("content")
                    or data.get("answer")
                    or (data.get("results") or [{}])[0].get("content")
                )
                if text and patient_name.lower() in str(text).lower():
                    print(f"Nia patient history found for {patient_name}: {len(str(text))} chars")
                    return str(text)[:800]
    except Exception as e:
        print(f"Nia history query error: {e}")

    return None


async def store_session(patient_name: str, condition: str, session_data: dict):
    """Store session summary in Nia as a documentation source for future retrieval."""
    if not NIA_API_KEY:
        return

    content = (
        f"NeuroAssist session for {patient_name} ({condition}).\n"
        + "\n".join(f"{k}: {v}" for k, v in session_data.items())
    )

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{NIA_BASE_URL}/sources",
                headers={
                    "Authorization": f"Bearer {NIA_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "type": "documentation",
                    "display_name": f"NeuroAssist — {patient_name} — {condition}",
                    "content": content,
                    "metadata": {"patient": patient_name, "condition": condition},
                },
                timeout=10.0,
            )
            if resp.status_code in (200, 201):
                print(f"Nia session stored for {patient_name}")
    except Exception as e:
        print(f"Nia store error: {e}")


def _local_benchmarks(condition: str, severity: str) -> dict:
    """Authoritative numeric benchmarks per condition/severity."""
    benchmarks = {
        "Parkinson's Disease": {
            "mild":     {"tremor_index": 0.02, "range_of_motion": 0.30, "symmetry": 0.85, "pitch_variance": 15, "speech_rate": 120},
            "moderate": {"tremor_index": 0.05, "range_of_motion": 0.20, "symmetry": 0.70, "pitch_variance": 10, "speech_rate": 100},
            "severe":   {"tremor_index": 0.10, "range_of_motion": 0.10, "symmetry": 0.55, "pitch_variance": 5,  "speech_rate": 80},
        },
        "Multiple Sclerosis": {
            "mild":     {"tremor_index": 0.01, "range_of_motion": 0.35, "symmetry": 0.88, "pitch_variance": 18, "speech_rate": 130},
            "moderate": {"tremor_index": 0.03, "range_of_motion": 0.25, "symmetry": 0.72, "pitch_variance": 12, "speech_rate": 110},
            "severe":   {"tremor_index": 0.07, "range_of_motion": 0.15, "symmetry": 0.58, "pitch_variance": 7,  "speech_rate": 85},
        },
        "Stroke Rehabilitation": {
            "mild":     {"tremor_index": 0.01, "range_of_motion": 0.40, "symmetry": 0.80, "pitch_variance": 20, "speech_rate": 125},
            "moderate": {"tremor_index": 0.03, "range_of_motion": 0.25, "symmetry": 0.60, "pitch_variance": 13, "speech_rate": 105},
            "severe":   {"tremor_index": 0.06, "range_of_motion": 0.12, "symmetry": 0.45, "pitch_variance": 6,  "speech_rate": 75},
        },
        "ALS": {
            "mild":     {"tremor_index": 0.02, "range_of_motion": 0.30, "symmetry": 0.82, "pitch_variance": 14, "speech_rate": 115},
            "moderate": {"tremor_index": 0.05, "range_of_motion": 0.18, "symmetry": 0.65, "pitch_variance": 9,  "speech_rate": 95},
            "severe":   {"tremor_index": 0.09, "range_of_motion": 0.08, "symmetry": 0.50, "pitch_variance": 4,  "speech_rate": 65},
        },
        "Cerebral Palsy": {
            "mild":     {"tremor_index": 0.03, "range_of_motion": 0.28, "symmetry": 0.78, "pitch_variance": 16, "speech_rate": 118},
            "moderate": {"tremor_index": 0.06, "range_of_motion": 0.18, "symmetry": 0.62, "pitch_variance": 10, "speech_rate": 98},
            "severe":   {"tremor_index": 0.11, "range_of_motion": 0.09, "symmetry": 0.48, "pitch_variance": 5,  "speech_rate": 72},
        },
        "Traumatic Brain Injury": {
            "mild":     {"tremor_index": 0.01, "range_of_motion": 0.38, "symmetry": 0.87, "pitch_variance": 19, "speech_rate": 128},
            "moderate": {"tremor_index": 0.04, "range_of_motion": 0.24, "symmetry": 0.68, "pitch_variance": 12, "speech_rate": 108},
            "severe":   {"tremor_index": 0.08, "range_of_motion": 0.11, "symmetry": 0.52, "pitch_variance": 6,  "speech_rate": 78},
        },
        "Huntington's Disease": {
            "mild":     {"tremor_index": 0.04, "range_of_motion": 0.25, "symmetry": 0.75, "pitch_variance": 13, "speech_rate": 112},
            "moderate": {"tremor_index": 0.08, "range_of_motion": 0.15, "symmetry": 0.58, "pitch_variance": 8,  "speech_rate": 92},
            "severe":   {"tremor_index": 0.14, "range_of_motion": 0.07, "symmetry": 0.42, "pitch_variance": 3,  "speech_rate": 62},
        },
    }
    condition_data = benchmarks.get(condition, benchmarks["Traumatic Brain Injury"])
    return condition_data.get(severity, condition_data["moderate"])
