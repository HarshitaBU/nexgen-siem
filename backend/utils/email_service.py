import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
import os
import time
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# STRICT: No hardcoded fallbacks allowed in code
SMTP_EMAIL = os.getenv("SMTP_EMAIL")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")

def send_email(subject, body, to_email):
    """Synchronous SMTP email sender using environment credentials"""
    if not SMTP_EMAIL or not SMTP_PASSWORD:
        print("EMAIL ERROR: SMTP credentials missing in .env. Email cannot be sent.")
        return False

    msg = MIMEMultipart()
    msg['From'] = SMTP_EMAIL
    msg['To'] = to_email
    msg['Subject'] = subject
    msg.attach(MIMEText(body, 'plain'))

    try:
        print("Email sending started")
        # Using Gmail SMTP as requested
        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls() # Secure the connection
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        
        text = msg.as_string()
        server.sendmail(SMTP_EMAIL, to_email, text)
        server.quit()
        
        print("Email sent successfully")
        return True
    except Exception as e:
        error_msg = str(e)
        if "5.4.5" in error_msg or "Daily user sending limit exceeded" in error_msg:
            print("⚠️ ALERT: Gmail Daily Sending Limit Exceeded. Messages are being queued but cannot be delivered by Google right now.")
        else:
            # Error logging without exposing password
            print(f"❌ Email failed to send. Error: {error_msg}")
        return False

LAST_ALERT_TIME = 0
ALERT_COOLDOWN_SECONDS = 60 # Reduced to 1 minute for live testing and visibility

def trigger_alert_email(alert_doc: dict, to_emails: list = None):
    """Trigger email ONLY if severity is HIGH/CRITICAL (with rate limiting)"""
    global LAST_ALERT_TIME
    
    current_time = time.time()
    if current_time - LAST_ALERT_TIME < ALERT_COOLDOWN_SECONDS:
        # Silently drop to prevent console spam and Gmail quota exhaustion during simulated attacks
        return
        
    LAST_ALERT_TIME = current_time

    severity = str(alert_doc.get("severity", "")).lower()
    
    if severity in ["high", "critical"]:
        ip = alert_doc.get("source_ip", "Unknown")
        risk = alert_doc.get("risk_score", 0)
        time_now = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")
        
        subject = "🚨 HIGH ALERT DETECTED"
        body = f"""HIGH ALERT DETECTED
------------------
Source IP: {ip}
Risk Score: {risk}
Timestamp: {time_now}

Message: This IP has been automatically blocked due to high risk activity.
"""
        
        # Determine recipients: use provided list, or fallback to SMTP_EMAIL
        recipients = to_emails if to_emails else []
        if not recipients and SMTP_EMAIL:
            recipients = [SMTP_EMAIL]

        for email in recipients:
            send_email(subject, body, email)
    else:
        # No email sent for low/medium
        pass
