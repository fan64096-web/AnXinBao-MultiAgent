
from app.modules.user.models import User

from sqlalchemy import select
class UserRepository:
    def __init__(self, session):
        self.session = session
    async def register_user(self, user: User):
        self.session.add(user)
        return user
    async def find_user_by_username(self, username: str):
        result = await self.session.execute(select(User).where(User.username == username))
        return result.scalar_one_or_none()

    async def find_user_by_id(self, user_id: int) -> User | None:
        return await self.session.get(User, user_id)
