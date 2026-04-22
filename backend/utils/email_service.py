import asyncio
from email.message import EmailMessage
import aiosmtplib
from config import settings

async def send_alert_email(alert_doc: dict):
    if not settings.smtp_email or not settings.smtp_password:
        print("SMTP credentials not configured. Skipping email.")
        return

    msg = EmailMessage()
    msg["From"] = settings.smtp_email
    # Send to the configured user email (analyst)
    msg["To"] = settings.user_email
    msg["Subject"] = f"SIEM Alert: {alert_doc.get('title', 'Security Alert')}"

    # Extract alert details
    title = alert_doc.get("title", "Unknown Alert")
    severity = alert_doc.get("severity", "low").upper()
    risk_score = alert_doc.get("risk_score", 0)
    description = alert_doc.get("description", "No description provided.")
    
    # Generic recommendation based on severity
    if severity == "CRITICAL" or severity == "HIGH":
        recommendation = "Immediate investigation required. Isolate the affected host and review logs."
    else:
        recommendation = "Review the alert for potential false positives or minor misconfigurations."

    body = f"""New Security Alert Detected

Title: {title}
Severity: {severity}
Risk Score: {risk_score:.2f}

Description:
{description}

Recommendation:
{recommendation}
"""
    msg.set_content(body)

    try:
        await aiosmtplib.send(
            msg,
            hostname="smtp.gmail.com",
            port=587,
            start_tls=True,
            username=settings.smtp_email,
            password=settings.smtp_password,
        )
        print(f"📧 Alert email sent successfully to {settings.user_email}")
    except Exception as e:
        print(f"❌ Failed to send alert email: {e}")

# Fire and forget helper
def trigger_alert_email(alert_doc: dict):
    asyncio.create_task(send_alert_email(alert_doc))
