import os
import httpx
from datetime import date

AGENTMAIL_API_KEY  = os.getenv("AGENTMAIL_API_KEY")
AGENTMAIL_INBOX_ID = os.getenv("AGENTMAIL_INBOX_ID")   # neuroassist@agentmail.to
AGENTMAIL_BASE_URL = "https://api.agentmail.to/v0"


async def send_report_email(
    to_email: str,
    patient_name: str,
    condition: str,
    summary: dict,
) -> bool:
    overall_score = summary.get("overall_score", "N/A")
    session_summary = summary.get("summary", "")
    next_steps = summary.get("next_steps", [])
    flag = summary.get("flag_for_review", False)
    encouragement = summary.get("encouragement", "")

    next_steps_html = "".join(f"<li>{step}</li>" for step in next_steps)
    flag_banner = (
        '<div style="background:#fee2e2;border-left:4px solid #ef4444;padding:12px;margin:16px 0;">'
        '<strong>⚠ Review Recommended:</strong> One or more scores were below threshold. Please consult your therapist.</div>'
        if flag else ""
    )

    body_html = f"""
<div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1f2937;">
  <div style="background:#6366f1;padding:24px;border-radius:8px 8px 0 0;">
    <h1 style="color:white;margin:0;font-size:22px;">NeuroAssist Session Report</h1>
    <p style="color:#c7d2fe;margin:4px 0 0;">{date.today().strftime("%B %d, %Y")}</p>
  </div>
  <div style="background:#f9fafb;padding:24px;border-radius:0 0 8px 8px;border:1px solid #e5e7eb;">
    <p><strong>Patient:</strong> {patient_name}</p>
    <p><strong>Condition:</strong> {condition}</p>
    <div style="background:white;border-radius:8px;padding:16px;text-align:center;margin:16px 0;border:1px solid #e5e7eb;">
      <p style="margin:0;color:#6b7280;font-size:14px;">Overall Session Score</p>
      <p style="margin:4px 0 0;font-size:48px;font-weight:bold;color:#6366f1;">{overall_score}</p>
      <p style="margin:0;color:#6b7280;font-size:14px;">out of 100</p>
    </div>
    {flag_banner}
    <h3 style="color:#374151;">Clinical Summary</h3>
    <p style="color:#4b5563;">{session_summary}</p>
    <h3 style="color:#374151;">Next Steps</h3>
    <ul style="color:#4b5563;">{next_steps_html}</ul>
    <div style="background:#ede9fe;border-radius:8px;padding:16px;margin-top:16px;">
      <p style="margin:0;color:#5b21b6;font-style:italic;">"{encouragement}"</p>
    </div>
    <p style="margin-top:24px;font-size:12px;color:#9ca3af;">
      Sent by NeuroAssist · Powered by AgentMail & Anthropic Claude
    </p>
  </div>
</div>
"""

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{AGENTMAIL_BASE_URL}/inboxes/{AGENTMAIL_INBOX_ID}/messages/send",
                headers={
                    "Authorization": f"Bearer {AGENTMAIL_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "to": to_email,
                    "subject": f"[NeuroAssist] Session Report — {patient_name} — {condition} — {date.today()}",
                    "html": body_html,
                },
                timeout=15.0,
            )
            response.raise_for_status()
            print(f"AgentMail sent to {to_email}: {response.status_code}")
            return True
    except Exception as e:
        print(f"AgentMail error: {e}")
        return False
