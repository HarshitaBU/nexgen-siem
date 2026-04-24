import sys
import os
from datetime import datetime

# Add the current directory to sys.path
sys.path.append(os.getcwd())

from utils.email_service import send_email

print("--- MANUAL SMTP TEST ---")
print(f"Time: {datetime.now()}")

subject = "🧪 SIEM MANUAL SMTP TEST"
body = "This is a manual test to verify SMTP connectivity and authentication."
to_email = "buharshitha5@gmail.com"

print(f"Target Recipient: {to_email}")
print("Starting send process...")

success = send_email(subject, body, to_email)

if success:
    print("SUCCESS: The test email was accepted by the SMTP server.")
else:
    print("FAILURE: Check the error message above.")
