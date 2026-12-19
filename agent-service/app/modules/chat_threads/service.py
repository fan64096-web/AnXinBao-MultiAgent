
from uuid import UUID

from langchain_core.messages import HumanMessage, AIMessage
from langgraph.graph.state import CompiledStateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.chat_threads.exceptions import ChatThreadNotFoundException
from app.modules.chat_threads.models import ChatThread
from app.modules.chat_threads.repository import ChatThreadRepository
from app.modules.chat_threads.schemas import ChatMessageResponse, ChatHistoryResponse


class ChatThreadService:
    def __init__(self, session: AsyncSession,agent: CompiledStateGraph):
        self.session = session
        self.agent = agent
        self.repository = ChatThreadRepository(session)
    async def add(self, user_id: int, title: str) -> ChatThread:
        async with self.session.begin():
            chat_thread = ChatThread(user_id=user_id, title=title)
            await self.repository.get_chat_thread(chat_thread)
            return chat_thread
    async def list_by_user_id(self, user_id: int):
        return await self.repository.get_list_by_user_id(user_id)
    async def rename(self, id: UUID, user_id: int, title: str) -> ChatThread:
        async with self.session.begin():
            result = await self.repository.required_owner(id, user_id)
            if not result:
                raise ChatThreadNotFoundException()
            result.title = title
            await self.session.flush()
            await self.session.refresh(result)
            return result
    async def delete_thread(self, id: UUID, user_id: int):
        async with self.session.begin():
            result = await self.repository.required_owner(id, user_id)
            if not result:
                raise ChatThreadNotFoundException()
            await self.repository.delete_chat_thread(result)
            await self.agent.checkpointer.adelete_thread(str(id))
    async def get_history_service(self,user_id: int, thread_id: UUID):
        result = await self.repository.required_owner(thread_id, user_id)
        if not result:
            raise ChatThreadNotFoundException()
        config = {"configurable": {"thread_id": str(thread_id)}}
        snapshot = await self.agent.aget_state(config)
        state = snapshot.values
        additional_info = state.get("additional_info") or {}
        messages =[]
        for message in state.get("messages", []):
            if isinstance(message, HumanMessage):
                role ="user"
                messages.append(ChatMessageResponse(role=role, content=message.text))
            elif isinstance(message, AIMessage):
                if message.tool_calls or not message.text:
                    continue
                role ="assistant"
                sources = additional_info.get(str(message.id))
                messages.append(ChatMessageResponse(role=role, content=message.text,additional_info=sources))
            else:
                continue
        interrupts = snapshot.interrupts

        return ChatHistoryResponse(
            thread_id=thread_id,
            messages=messages,
            interrupt=interrupts[0].value if interrupts else None,
        )
