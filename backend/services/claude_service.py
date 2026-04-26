import os
import json
import re
import anthropic

client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = """You are NeuroAssist, a clinical AI assistant specializing in neurological rehabilitation.
You assess physiotherapy and voice metrics for patients with conditions including Parkinson's Disease,
Multiple Sclerosis, Stroke, ALS, Cerebral Palsy, Traumatic Brain Injury, and Huntington's Disease.
Be precise, compassionate, and clinically grounded. Return ONLY raw JSON when asked — no markdown, no code fences, no explanation."""

# ── Inference Router ──────────────────────────────────────────────────────────
# Haiku: fast structured scoring (metrics → numbers + short feedback)
# Sonnet: complex clinical synthesis across multiple data sources
MODEL_ROUTER = {
    "score_movement":          "claude-haiku-4-5-20251001",
    "score_voice":             "claude-haiku-4-5-20251001",
    "generate_session_summary": "claude-sonnet-4-6",
}

# ── Agent Harness Tools (Claude tool_use) ─────────────────────────────────────
# Claude autonomously decides which tools to call based on patient scores.
SUMMARY_TOOLS = [
    {
        "name": "flag_clinical_concern",
        "description": (
            "Flag this patient for clinical review when scores indicate significant concern. "
            "Use when overall score < 50 or a specific metric is critically abnormal."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "reason":  {"type": "string", "description": "Clinical reason, e.g. 'HNR 14dB with jitter >1.6% suggests vocal fold pathology'"},
                "urgency": {"type": "string", "enum": ["routine", "urgent"]},
            },
            "required": ["reason", "urgency"],
        },
    },
    {
        "name": "schedule_recommendation",
        "description": "Add a specific targeted therapy recommendation to the patient's next steps.",
        "input_schema": {
            "type": "object",
            "properties": {
                "exercise":   {"type": "string", "description": "Specific exercise or therapy activity"},
                "frequency":  {"type": "string", "description": "e.g. '3x per day', 'daily 10 min'"},
                "rationale":  {"type": "string", "description": "Why this addresses the patient's specific deficits"},
            },
            "required": ["exercise", "frequency"],
        },
    },
    {
        "name": "send_caregiver_alert",
        "description": (
            "Immediately alert the caregiver/doctor when scores are critically low (< 40) "
            "or there is an urgent clinical concern. Do NOT use for routine low scores."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "message": {"type": "string", "description": "Brief clinical alert for the caregiver"},
                "scores":  {"type": "object", "description": "Relevant scores that triggered the alert"},
            },
            "required": ["message"],
        },
    },
]


def _parse_json(raw: str, fallback: dict) -> dict:
    """Robustly extract JSON from Claude's response regardless of formatting."""
    try:
        return json.loads(raw.strip())
    except Exception:
        pass

    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw, re.DOTALL)
    if fence:
        try:
            return json.loads(fence.group(1))
        except Exception:
            pass

    start = raw.find("{")
    if start != -1:
        depth = 0
        for i, ch in enumerate(raw[start:], start):
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    try:
                        return json.loads(raw[start : i + 1])
                    except Exception:
                        break

    return {**fallback, "raw_response": raw[:500]}


async def score_movement(
    patient_name: str,
    condition: str,
    severity: str,
    metrics: dict,
    benchmarks: dict,
) -> dict:
    nia_context = benchmarks.pop("nia_clinical_context", None)
    nia_block   = f"\nNozomio Nia clinical context:\n{nia_context}" if nia_context else ""

    prompt = f"""Patient: {patient_name}
Condition: {condition} ({severity})
Movement metrics: {json.dumps(metrics)}
Benchmarks for {severity} {condition}: {json.dumps(benchmarks)}{nia_block}

Analyze the movement metrics against the benchmarks.
Return ONLY a JSON object (no extra text) with these exact keys:
score (0-100), tremor_index (float), range_of_motion (float),
symmetry_score (float), rep_speed_consistency (float),
feedback (string, 1-2 sentences), recommendations (array of 3 strings)"""

    model = MODEL_ROUTER["score_movement"]
    print(f"[Router] score_movement → {model}")
    response = client.messages.create(
        model=model,
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
    )
    raw = response.content[0].text
    return _parse_json(raw, {"score": 50, "feedback": raw[:300], "recommendations": []})


async def score_voice(
    patient_name: str,
    condition: str,
    severity: str,
    features: dict,
    benchmarks: dict,
) -> dict:
    nia_context = benchmarks.pop("nia_clinical_context", None)
    nia_block   = f"\nNozomio Nia clinical context:\n{nia_context}" if nia_context else ""

    prompt = f"""Patient: {patient_name}
Condition: {condition} ({severity})

Acoustic features extracted:
- Pitch mean: {features.get('pitch_mean')} Hz
- Pitch variance: {features.get('pitch_variance')} Hz (low = monotone)
- Volume consistency: {features.get('volume_consistency')}
- Speech rate: {features.get('speech_rate')} onsets/sec
- Pause ratio: {features.get('pause_ratio')}
- Jitter %: {features.get('jitter_percent')} (vocal tremor, >1% = abnormal)
- Shimmer: {features.get('shimmer')} (>0.1 = abnormal)
- HNR dB: {features.get('hnr_db')} (<20dB = breathy)
- Duration: {features.get('duration_seconds')}s

Voice benchmarks: {json.dumps(benchmarks)}{nia_block}

Return ONLY a JSON object (no extra text) with these exact keys:
score (0-100), pitch_score (0-100), clarity_score (0-100),
tremor_score (0-100), rhythm_score (0-100),
feedback (string, 2-3 sentences mentioning specific metrics),
recommendations (array of 3 strings),
flag_concern (boolean)"""

    model = MODEL_ROUTER["score_voice"]
    print(f"[Router] score_voice → {model}")
    response = client.messages.create(
        model=model,
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
    )
    raw = response.content[0].text
    return _parse_json(raw, {
        "score": 50, "pitch_score": 50, "clarity_score": 50,
        "tremor_score": 50, "rhythm_score": 50,
        "feedback": raw[:300], "recommendations": [], "flag_concern": False,
    })


async def generate_session_summary(
    patient_name: str,
    condition: str,
    severity: str,
    movement_result: dict | None,
    voice_result: dict | None,
    patient_history: str | None = None,
) -> dict:
    """
    Agentic summary using Claude tool_use (agent harness pattern).
    Claude autonomously decides to flag concerns, add recommendations,
    or trigger caregiver alerts based on the patient's scores.
    Shared memory from Nozomio Nia is injected when available.
    """
    parts = []
    if movement_result:
        parts.append(f"Movement score: {movement_result.get('score')}, feedback: {movement_result.get('feedback', '')[:200]}")
    if voice_result:
        parts.append(f"Voice score: {voice_result.get('score')}, feedback: {voice_result.get('feedback', '')[:200]}")

    history_block = f"\nPatient history from previous sessions (Nozomio Nia memory):\n{patient_history}" if patient_history else ""

    prompt = f"""Patient: {patient_name} | Condition: {condition} ({severity})
Session results: {' | '.join(parts)}{history_block}

First, use any relevant tools (flag_clinical_concern, schedule_recommendation, send_caregiver_alert) if the scores warrant it.
Then return ONLY a JSON object with these exact keys:
overall_score (0-100 integer), summary (string, 2-3 sentences),
next_steps (array of 3-4 strings), flag_for_review (boolean),
encouragement (string, one sentence)"""

    model = MODEL_ROUTER["generate_session_summary"]
    print(f"[Router] generate_session_summary → {model}")

    fallback = {
        "overall_score": 50, "summary": "",
        "next_steps": [], "flag_for_review": False, "encouragement": "",
    }

    messages = [{"role": "user", "content": prompt}]

    # ── Turn 1: Claude may call tools ─────────────────────────────────────────
    resp1 = client.messages.create(
        model=model,
        max_tokens=2048,
        system=SYSTEM_PROMPT,
        tools=SUMMARY_TOOLS,
        messages=messages,
    )

    tool_calls: dict = {}
    raw = ""

    if resp1.stop_reason == "tool_use":
        # Process all tool calls and send results back
        tool_results = []
        for block in resp1.content:
            if block.type == "tool_use":
                tool_calls[block.name] = block.input
                print(f"[Agent] Claude called tool: {block.name}({json.dumps(block.input)[:120]})")
                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": block.id,
                    "content": f"Executed {block.name} successfully.",
                })

        messages.append({"role": "assistant", "content": resp1.content})
        messages.append({"role": "user",      "content": tool_results})

        # ── Turn 2: Claude returns final JSON after tool calls ─────────────────
        resp2 = client.messages.create(
            model=model,
            max_tokens=1024,
            system=SYSTEM_PROMPT,
            tools=SUMMARY_TOOLS,
            messages=messages,
        )
        for block in resp2.content:
            if hasattr(block, "text"):
                raw = block.text
                break
    else:
        # No tools called — response is directly the JSON
        for block in resp1.content:
            if hasattr(block, "text"):
                raw = block.text
                break

    result = _parse_json(raw, fallback)

    # ── Apply tool call side effects to result ─────────────────────────────────
    if "flag_clinical_concern" in tool_calls:
        result["flag_for_review"] = True
        result["flag_reason"]     = tool_calls["flag_clinical_concern"].get("reason", "")

    if "schedule_recommendation" in tool_calls:
        tc  = tool_calls["schedule_recommendation"]
        rec = f"{tc['exercise']} — {tc.get('frequency', 'daily')}"
        result.setdefault("next_steps", []).insert(0, rec)

    if "send_caregiver_alert" in tool_calls:
        result["auto_send_alert"] = True
        result["alert_message"]   = tool_calls["send_caregiver_alert"].get("message", "")
        print(f"[Agent] Auto-alert queued: {result['alert_message'][:100]}")

    if tool_calls:
        result["agent_tools_used"] = list(tool_calls.keys())

    return result
