from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime
from auth import (
    verify_password, create_access_token, get_current_user,
    require_admin, hash_password
)
from models.schemas import TokenResponse
from db import get_db
from config import settings
from utils.otp_service import create_and_send_otp, verify_otp

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Demo emails that bypass OTP
DEMO_EMAILS = {
    "admin@siem.local", 
    "analyst@siem.local",
    "deekshas1206@gmail.com",
    "buharshitha5@gmail.com",
    "dhanyah725@gmail.com",
    "deekshassss66@gmail.com"
}


# ── Request Models ──────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    org_name: str = Field(min_length=2)
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=2)
    role: str = "analyst"  # admin, analyst, soc


class OTPRequest(BaseModel):
    email: EmailStr


class OTPVerifyRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)


class LoginVerifyRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)


class VerifyCompanyRequest(BaseModel):
    email: EmailStr
    role: str


# ── Mock Companies ──────────────────────────────────────────────────
ALLOWED_COMPANY_DOMAINS = {
    "google.com", "microsoft.com", "amazon.com", "tesla.com",
    "apple.com", "meta.com", "nexgen.siem", "soc.local"
}

ALLOWED_INDIVIDUAL_EMAILS = {
    "deekshas1206@gmail.com",
    "buharshitha5@gmail.com",
    "dhanyah725@gmail.com",
    "deekshassss66@gmail.com",
    "dhanyah0614@gmail.com",
}


# ── Login (supports both direct + OTP flow) ─────────────────────────
@router.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    db = get_db()
    user = await db.users.find_one({"email": form_data.username})
    if not user or not verify_password(form_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")

    # Demo accounts bypass OTP
    if form_data.username in DEMO_EMAILS:
        token = create_access_token({"sub": user["email"], "role": user["role"]})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": str(user["_id"]),
                "email": user["email"],
                "name": user.get("name", "User"),
                "role": user["role"],
            },
        }

    # Real accounts: send OTP
    await create_and_send_otp(form_data.username)
    return {
        "otp_required": True,
        "email": form_data.username,
        "message": "OTP sent to your email. Please verify to complete login.",
    }


# ── Login Verify (2FA step 2) ───────────────────────────────────────
@router.post("/login/verify")
async def login_verify(body: LoginVerifyRequest):
    db = get_db()
    user = await db.users.find_one({"email": body.email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    valid = await verify_otp(body.email, body.code)
    if not valid:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    token = create_access_token({"sub": user["email"], "role": user["role"]})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user.get("name", "User"),
            "role": user["role"],
        },
    }


# ── Verify Company (Professional Domain Check) ──────────────────────
@router.post("/verify-company")
async def verify_company(body: VerifyCompanyRequest):
    """Checks if email domain is in allowed corporate list and validates role."""
    email_lower = body.email.lower()
    domain = email_lower.split('@')[-1]
    
    is_allowed = domain in ALLOWED_COMPANY_DOMAINS or email_lower in ALLOWED_INDIVIDUAL_EMAILS
    
    if is_allowed:
        # Validate role
        valid_roles = {"admin", "analyst", "viewer"}
        role = body.role.lower()
        
        if role not in valid_roles:
            raise HTTPException(
                status_code=400, 
                detail=f"Role '{body.role}' is not permitted for new corporate registrations. Allowed roles: {', '.join(valid_roles)}"
            )
            
        return {
            "success": True,
            "message": "Company domain and role verified successfully.",
            "data": {
                "company_domain": domain,
                "assigned_role": role,
                "is_professional": True
            }
        }
    else:
        raise HTTPException(
            status_code=403, 
            detail="Domain not recognized. Please use a verified corporate email address."
        )


# ── Register (public) ───────────────────────────────────────────────
@router.post("/register", status_code=201)
async def register(body: RegisterRequest):
    """Public registration — creates user and sends OTP."""
    db = get_db()

    existing = await db.users.find_one({"email": body.email})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    # Validate role
    valid_roles = {"admin", "analyst", "soc"}
    role = body.role.lower() if body.role.lower() in valid_roles else "analyst"

    user_doc = {
        "email": body.email,
        "password": hash_password(body.password),
        "name": body.name,
        "role": role,
        "org_name": body.org_name,
        "is_active": True,
        "is_verified": False,
        "created_at": datetime.utcnow(),
    }
    result = await db.users.insert_one(user_doc)

    # Send OTP for verification
    await create_and_send_otp(body.email)

    return {
        "id": str(result.inserted_id),
        "email": body.email,
        "message": "Account created. OTP sent to your email for verification.",
    }


# ── Send OTP ─────────────────────────────────────────────────────────
@router.post("/send-otp")
async def send_otp(body: OTPRequest):
    db = get_db()
    user = await db.users.find_one({"email": body.email})
    if not user:
        raise HTTPException(status_code=404, detail="Email not registered")

    await create_and_send_otp(body.email)
    return {"message": "OTP sent successfully", "email": body.email}


# ── Verify OTP ───────────────────────────────────────────────────────
@router.post("/verify-otp")
async def verify_otp_endpoint(body: OTPVerifyRequest):
    db = get_db()
    user = await db.users.find_one({"email": body.email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    valid = await verify_otp(body.email, body.code)
    if not valid:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    # Mark user as verified
    await db.users.update_one(
        {"email": body.email},
        {"$set": {"is_verified": True}}
    )

    token = create_access_token({"sub": user["email"], "role": user["role"]})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user.get("name", "User"),
            "role": user["role"],
        },
    }


# ── Me ───────────────────────────────────────────────────────────────
@router.get("/me")
async def me(current_user=Depends(get_current_user)):
    return {
        "id": current_user.get("id") or str(current_user.get("_id", "")),
        "email": current_user["email"],
        "name": current_user["name"],
        "role": current_user["role"],
    }


# ── Admin: List Users ────────────────────────────────────────────────
@router.get("/users", dependencies=[Depends(require_admin)])
async def list_users():
    db = get_db()
    users = await db.users.find({}, {"password": 0}).to_list(100)
    for u in users:
        u["id"] = str(u.pop("_id"))
    return users


# ── Admin: Delete User ───────────────────────────────────────────────
@router.delete("/users/{email}", dependencies=[Depends(require_admin)])
async def delete_user(email: str):
    db = get_db()
    result = await db.users.delete_one({"email": email})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}


# ── Suggested Queries ─────────────────────────────────────────────────
@router.get("/suggested-queries")
async def suggested_queries():
    return {
        "queries": [
            "What should I do about brute force attacks?",
            "How do I respond to lateral movement?",
            "What are my top threats right now?",
        ]
    }
