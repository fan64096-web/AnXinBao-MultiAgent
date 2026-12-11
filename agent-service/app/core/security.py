from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings
from pwdlib import PasswordHash

password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)

def create_access_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
        "token_use": "access"
    }
    return jwt.encode(payload, settings.app.jwt_secret, algorithm="HS256")
REFRESH_TTL = timedelta(days=7)
def create_refresh_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + REFRESH_TTL,
        "token_use": "refresh",
    }
    return jwt.encode(payload, settings.app.jwt_secret, algorithm="HS256")
def decode_refresh_token(token: str) -> int:
    payload = jwt.decode(
        token,
        settings.app.jwt_secret,
        algorithms=["HS256"],
        options={"require": ["sub", "exp"]},
    )
    if payload.get("token_use") != "refresh":
        raise jwt.InvalidTokenError("Expected a refresh token")

    return int(payload["sub"])
