from jwt import InvalidTokenError
from sqlalchemy.ext.asyncio import AsyncSession

from fastapi.concurrency import run_in_threadpool
from app.core.security import hash_password, password_hasher, decode_refresh_token


from app.modules.user.exception import (
    INVALID_REGISTER_REQUEST_Exception,
    USER_EMAIL_EXISTS_Exception,
    USER_OR_PASSWORD_NOT_FOUND_Exception, INVALID_REGISTER_Token_Exception, USER_NOT_FOUND_Exception,
    INACTIVE_USER_Exception)
from app.modules.user.models import User
from app.modules.user.repository import UserRepository
from sqlalchemy.exc import IntegrityError

class UserService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = UserRepository(session)
    async def register_user_service(self, username: str, email: str, password: str):
        username = username.strip()
        if not username or "@" not in email or len(password) < 6:
            raise INVALID_REGISTER_REQUEST_Exception()
        try:
            hashed_password = await run_in_threadpool(hash_password, password)
            async with self.session.begin():
                user = User(username=username, email=email, password_hash=hashed_password, display_name=username)
                return await self.repository.register_user(user)
        except IntegrityError as exc:
            driver_error = getattr(exc.orig, "__cause__", None)
            constraint = getattr(driver_error, "constraint_name", None)

            if constraint in {"users_username_key", "users_email_key"}:
                raise USER_EMAIL_EXISTS_Exception() from exc
            raise
    async def login_user_service(self, username: str, password: str):
        user = await self.repository.find_user_by_username(username)
        if user and user.password_hash != "!" and password_hasher.verify(password, user.password_hash):
            return user
        else:
            raise USER_OR_PASSWORD_NOT_FOUND_Exception()

    async def refresh_user(self, refresh_token: str | None) -> User:
        if not refresh_token:
            raise INVALID_REGISTER_Token_Exception()

        try:
            user_id = decode_refresh_token(refresh_token)
        except (InvalidTokenError, ValueError) as exc:
            raise INVALID_REGISTER_Token_Exception() from exc

        user = await self.repository.find_user_by_id(user_id)
        if user is None:
            raise USER_NOT_FOUND_Exception()
        if user.status != "active":
            raise INACTIVE_USER_Exception()

        return user
