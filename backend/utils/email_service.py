import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
import os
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
        # Error logging without exposing password
        print(f"Email failed to send. Error: {str(e)}")
        return False

def trigger_alert_email(alert_doc: dict):
    """Trigger email ONLY if severity is HIGH/CRITICAL"""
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
        
        # As per request: Use SMTP_EMAIL as both sender and receiver
        if SMTP_EMAIL:
            send_email(subject, body, SMTP_EMAIL)
    else:
        # No email sent for low/medium
        pass
