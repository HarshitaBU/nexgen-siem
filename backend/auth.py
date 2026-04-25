from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from config import settings
from db import get_db

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.jwt_expire_minutes))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(token: str = Depends(oauth2_scheme)):
    payload = decode_token(token)
    email: str = payload.get("sub")
    if not email:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    db = get_db()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    user["_id"] = str(user["_id"])
    return user


async def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


async def seed_default_users():
    db = get_db()

    defaults = [
        {
            "email": "admin@siem.local",
            "password": hash_password("Admin@123"),
            "name": "Admin",
            "role": "admin",
            "is_active": True,
            "is_verified": True,
            "org_name": "NexGen SIEM",
        },
        {
            "email": "analyst@siem.local",
            "password": hash_password("Analyst@123"),
            "name": "Analyst",
            "role": "analyst",
            "is_active": True,
            "is_verified": True,
            "org_name": "NexGen SIEM",
        },
        {
            "email": "deekshas1206@gmail.com",
            "password": hash_password("deeksha123"),
            "name": "Deeksha",
            "role": "admin",
            "is_active": True,
            "is_verified": True,
            "org_name": "Professional SOC",
        },
        {
            "email": "buharshitha5@gmail.com",
            "password": hash_password("Doggy@123"),
            "name": "Harshitha",
            "role": "analyst",
            "is_active": True,
            "is_verified": True,
            "org_name": "Professional SOC",
        },
        {
            "email": "dhanyah725@gmail.com",
            "password": hash_password("dhana123"),
            "name": "Dhanya",
            "role": "analyst",
            "is_active": True,
            "is_verified": True,
            "org_name": "Professional SOC",
        },
        {
            "email": "deekshassss66@gmail.com",
            "password": hash_password("deeksha123"),
            "name": "Deeksha Alert",
            "role": "admin",
            "is_active": True,
            "is_verified": True,
            "org_name": "NexGen SIEM",
        },
        {
            "email": "buharshi80@gmail.com",
            "password": hash_password("Harshi@123"),
            "name": "Harshi Analyst",
            "role": "analyst",
            "is_active": True,
            "is_verified": True,
            "org_name": "Professional SOC",
        },
        {
            "email": "dhanyah0614@gmail.com",
            "password": hash_password("Dhanya@123456"),
            "name": "Dhanya Admin",
            "role": "admin",
            "is_active": True,
            "is_verified": True,
            "org_name": "Professional SOC",
        }
    ]

    for user in defaults:
        await db.users.update_one(
            {"email": user["email"]},
            {"$set": user},
            upsert=True
        )
        print(f"[+] Synced user: {user['email']}")