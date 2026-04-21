from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordRequestForm
from datetime import timedelta
from auth import (
    verify_password, create_access_token, get_current_user,
    require_admin, hash_password
)
from models.schemas import UserCreate, TokenResponse
from db import get_db
from config import settings

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    db = get_db()
    user = await db.users.find_one({"email": form_data.username})
    if not user or not verify_password(form_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")

    token = create_access_token({"sub": user["email"], "role": user["role"]})
    return TokenResponse(
        access_token=token,
        user={
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user.get("name", "User"),
            "role": user["role"],
        },
    )


@router.post("/register", status_code=201)
async def register(body: UserCreate, admin=Depends(require_admin)):
    """Admin-only: register a new user."""
    db = get_db()
    existing = await db.users.find_one({"email": body.email})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    from datetime import datetime
    user_doc = {
        "email": body.email,
        "password": hash_password(body.password),
        "name": body.name,
        "role": body.role,
        "is_active": True,
        "created_at": datetime.utcnow(),
    }
    result = await db.users.insert_one(user_doc)
    return {"id": str(result.inserted_id), "email": body.email, "role": body.role}


@router.get("/me")
async def me(current_user=Depends(get_current_user)):
    return {
        "id": current_user.get("id") or str(current_user.get("_id", "")),
        "email": current_user["email"],
        "name": current_user["name"],
        "role": current_user["role"],
    }


@router.get("/users", dependencies=[Depends(require_admin)])
async def list_users():
    db = get_db()
    users = await db.users.find({}, {"password": 0}).to_list(100)
    for u in users:
        u["id"] = str(u.pop("_id"))
    return users


@router.delete("/users/{email}", dependencies=[Depends(require_admin)])
async def delete_user(email: str):
    db = get_db()
    result = await db.users.delete_one({"email": email})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}
