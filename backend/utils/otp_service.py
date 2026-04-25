"""
OTP Service — Generates, stores, validates OTPs and sends them via email.
Uses existing SMTP credentials from .env (SMTP_EMAIL / SMTP_PASSWORD).
"""
import random
import string
from datetime import datetime, timedelta
from email.message import EmailMessage
import aiosmtplib
from config import settings
from db import get_db


def generate_otp(length: int = 6) -> str:
    """Generate a random numeric OTP."""
    return ''.join(random.choices(string.digits, k=length))


async def store_otp(email: str, otp: str, expires_minutes: int = 5):
    """Store OTP in MongoDB with expiry."""
    db = get_db()
    expires_at = datetime.utcnow() + timedelta(minutes=expires_minutes)

    # Remove any existing OTPs for this email
    await db.otps.delete_many({"email": email})

    await db.otps.insert_one({
        "email": email,
        "code": otp,
        "expires_at": expires_at,
        "created_at": datetime.utcnow(),
        "verified": False,
    })


async def verify_otp(email: str, code: str) -> bool:
    """Validate an OTP. Returns True if valid and not expired."""
    db = get_db()
    record = await db.otps.find_one({
        "email": email,
        "code": code,
        "verified": False,
    })

    if not record:
        return False

    if datetime.utcnow() > record["expires_at"]:
        # Expired
        await db.otps.delete_one({"_id": record["_id"]})
        return False

    # Mark as verified and clean up
    await db.otps.delete_many({"email": email})
    return True


async def send_otp_email(email: str, otp: str):
    """Send OTP via Gmail SMTP."""
    if not settings.smtp_email or not settings.smtp_password:
        print(f"⚠️  SMTP not configured. OTP for {email}: {otp}")
        return

    msg = EmailMessage()
    msg["From"] = settings.smtp_email
    msg["To"] = email
    msg["Subject"] = "🔐 Your SIEM Verification Code"

    html_body = f"""
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #0f172a, #1e293b); border-radius: 16px; padding: 40px; border: 1px solid #334155;">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="display: inline-block; background: linear-gradient(135deg, #3b82f6, #8b5cf6); border-radius: 12px; padding: 12px; margin-bottom: 16px;">
                    <span style="font-size: 24px;">🛡️</span>
                </div>
                <h1 style="color: #f1f5f9; font-size: 22px; margin: 0;">NexGen SIEM</h1>
                <p style="color: #94a3b8; font-size: 13px; margin-top: 4px;">AI-Powered Security Platform</p>
            </div>

            <p style="color: #cbd5e1; font-size: 14px; text-align: center; margin-bottom: 24px;">
                Your verification code is:
            </p>

            <div style="background: #0f172a; border: 2px solid #3b82f6; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                <span style="font-size: 36px; font-weight: bold; letter-spacing: 12px; color: #3b82f6; font-family: monospace;">
                    {otp}
                </span>
            </div>

            <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
                This code expires in <strong style="color: #f59e0b;">5 minutes</strong>.<br>
                If you didn't request this, ignore this email.
            </p>
        </div>

        <p style="color: #64748b; font-size: 11px; text-align: center; margin-top: 20px;">
            © NexGen SIEM · AI-Powered Threat Detection & Response
        </p>
    </div>
    """

    msg.set_content(f"Your NexGen SIEM verification code is: {otp}\n\nThis code expires in 5 minutes.")
    msg.add_alternative(html_body, subtype="html")

    try:
        await aiosmtplib.send(
            msg,
            hostname="smtp.gmail.com",
            port=587,
            start_tls=True,
            username=settings.smtp_email,
            password=settings.smtp_password,
        )
        print(f"📧 OTP email sent to {email}")
    except Exception as e:
        error_msg = str(e)
        if "5.4.5" in error_msg or "Daily user sending limit exceeded" in error_msg:
            print(f"⚠️  ALERT: Gmail Daily Sending Limit Reached. Cannot send OTP email to {email}.")
        else:
            print(f"❌ Failed to send OTP email to {email}: {e}")
        
        # Always provide the OTP in console as a developer/admin fallback
        print(f"🔑 MANUAL FALLBACK — OTP for {email}: {otp}")


async def create_and_send_otp(email: str) -> str:
    """Generate, store, and send an OTP. Returns the OTP code."""
    otp = generate_otp()
    await store_otp(email, otp)
    await send_otp_email(email, otp)
    return otp
