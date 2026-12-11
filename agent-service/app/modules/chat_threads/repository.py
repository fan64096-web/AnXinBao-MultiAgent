from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.modules.chat_threads.models import ChatThread
class ChatThreadRepository:
    def __init__(self, session: AsyncSession):
        self.session = session
    async def get_chat_thread(self, chat_thread:ChatThread):
        self.session.add(chat_thread)
    async def get_list_by_user_id(self, user_id: int):
        result =await self.session.scalars(
            select(ChatThread)
            .where(ChatThread.user_id == user_id)
            .order_by(ChatThread.updated_at.desc(),ChatThread.created_at.desc())
        )
        return list(result.all())
    async def required_owner(self, id: UUID, user_id: int) :
        return await self.session.scalar(
            select(ChatThread)
            .where(ChatThread.id == id)
            .where(ChatThread.user_id == user_id)
        )
    async def delete_chat_thread(self, chat_thread:ChatThread):
        return await self.session.delete(chat_thread)
