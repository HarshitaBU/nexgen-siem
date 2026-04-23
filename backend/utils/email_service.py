import asyncio
from email.message import EmailMessage
import aiosmtplib
from config import settings

async def send_alert_email(alert_doc: dict):
    if not settings.smtp_email or not settings.smtp_password:
        print("SMTP credentials not configured. Skipping email.")
        return

    from db import get_db
    db = get_db()
    
    # Fetch all analysts to receive the alert
    analysts = await db.users.find({"role": "analyst"}).to_list(100)
    recipient_emails = [a["email"] for a in analysts]
    
    # Always include the configured admin email as a fallback/primary recipient
    if settings.admin_email and settings.admin_email not in recipient_emails:
        recipient_emails.append(settings.admin_email)
    
    if not recipient_emails:
        print("No analyst or admin emails found to send alert to.")
        return

    # Extract alert details for the body
    title = alert_doc.get("title", "Unknown Alert")
    severity = alert_doc.get("severity", "low").upper()
    risk_score = alert_doc.get("risk_score", 0)
    description = alert_doc.get("description", "No description provided.")
    
    recommendation = "Immediate investigation required." if severity in ["CRITICAL", "HIGH"] else "Review for potential misconfigurations."

    body = f"""New Security Alert Detected
---------------------------
Title: {title}
Severity: {severity}
Risk Score: {risk_score:.2f}

Description:
{description}

Recommendation:
{recommendation}
"""

    for email in recipient_emails:
        msg = EmailMessage()
        msg["From"] = settings.smtp_email
        msg["To"] = email
        msg["Subject"] = f"SIEM Alert: {title} ({severity})"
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
            print(f"📧 Alert email sent successfully to {email}")
        except Exception as e:
            print(f"❌ Failed to send alert email to {email}: {e}")

# Fire and forget helper
def trigger_alert_email(alert_doc: dict):
    asyncio.create_task(send_alert_email(alert_doc))
