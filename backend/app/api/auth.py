"""Authentication helpers and endpoints (PBKDF2 password hashing + HMAC signed tokens)."""
import base64
import hashlib
import hmac
import json
import secrets
import time
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models import User

router = APIRouter(prefix="/api/auth", tags=["Auth"])
security = HTTPBearer(auto_error=False)

TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random salt."""
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash."""
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(digest.hex(), expected_hex)


def _b64_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64_decode(text: str) -> bytes:
    padding = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode((text + padding).encode("ascii"))


def create_access_token(user: User) -> str:
    """Create a signed HMAC-SHA256 bearer token."""
    header = _b64_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64_encode(json.dumps({
        "sub": user.id,
        "username": user.username,
        "role": user.role,
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(settings.auth_secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64_encode(sig)}"


def decode_access_token(token: str) -> dict:
    """Verify and decode a signed bearer token."""
    try:
        header, payload, sig_b64 = token.split(".", 2)
        signing_input = f"{header}.{payload}".encode("ascii")
        expected_sig = hmac.new(settings.auth_secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
        if not hmac.compare_digest(_b64_encode(expected_sig), sig_b64):
            raise ValueError("Invalid signature")
        data = json.loads(_b64_decode(payload).decode("utf-8"))
        if data.get("exp", 0) < int(time.time()):
            raise ValueError("Token expired")
        return data
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        ) from exc


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Require an authenticated user via Bearer token."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    payload = decode_access_token(credentials.credentials)
    user = await db.get(User, payload.get("sub"))
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive",
        )
    return user


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=120)
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    organization: Optional[str] = Field("AgentGuard Workspace", max_length=120)
    job_title: Optional[str] = Field("Payment Operations", max_length=100)


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    organization: str = Field(..., min_length=2, max_length=120)
    job_title: Optional[str] = Field(None, max_length=100)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=4, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


def _user_dict(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "organization": user.organization or "AgentGuard HQ",
        "job_title": user.job_title or "Operator",
        "role": user.role,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/login")
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticate by login ID (email/username) and password."""
    norm_user = body.username.strip().lower()
    result = await db.execute(select(User).where(User.username == norm_user))
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email / login ID or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="User account is disabled")

    return {"access_token": create_access_token(user), "token_type": "bearer", "user": _user_dict(user)}


@router.post("/register", status_code=201)
async def register(body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Register a new operator/analyst account."""
    norm_user = body.username.strip().lower()
    clean_name = body.full_name.strip()
    if len(norm_user) < 3:
        raise HTTPException(status_code=422, detail="Login ID / email must be at least 3 characters")
    if len(clean_name) < 2:
        raise HTTPException(status_code=422, detail="Full name must be at least 2 characters")

    existing = (await db.execute(select(User).where(User.username == norm_user))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email / login ID already exists")

    user = User(
        id=str(uuid.uuid4()),
        username=norm_user,
        full_name=clean_name,
        organization=(body.organization or "AgentGuard Workspace").strip() or "AgentGuard Workspace",
        job_title=(body.job_title or "Payment Operations").strip() or "Payment Operations",
        password_hash=hash_password(body.password),
        role="OPERATOR",
        is_active=True,
    )
    db.add(user)
    await db.commit()

    return {
        "message": "Account created successfully",
        "access_token": create_access_token(user),
        "token_type": "bearer",
        "user": _user_dict(user),
    }


@router.get("/me")
async def me(current_user: User = Depends(get_current_user)):
    """Return currently authenticated user profile."""
    return _user_dict(current_user)


@router.patch("/profile")
async def update_profile(
    body: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update the authenticated user's profile details."""
    current_user.full_name = body.full_name.strip()
    current_user.organization = body.organization.strip()
    if body.job_title is not None:
        current_user.job_title = body.job_title.strip() or "Operator"
    await db.commit()
    return _user_dict(current_user)


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change the authenticated user's password."""
    if not verify_password(body.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    current_user.password_hash = hash_password(body.new_password)
    await db.commit()
    return {"message": "Password updated successfully"}


@router.get("/team")
async def list_team(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List workspace operators and admins."""
    users = (await db.execute(select(User).order_by(User.created_at.asc()))).scalars().all()
    return [_user_dict(u) for u in users]
