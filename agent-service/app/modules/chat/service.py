
from langchain_core.messages import HumanMessage, AIMessage
from langgraph.graph.state import CompiledStateGraph
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi.sse import EventSourceResponse, ServerSentEvent

from app.modules.chat_threads.exceptions import ChatThreadNotFoundException
from app.modules.chat_threads.repository import ChatThreadRepository
from app.modules.chat.schema import ChatRequest


class ChatService:
    def __init__(self, session: AsyncSession, agent: CompiledStateGraph):
        self.session = session
        self.agent = agent
        self.repository = ChatThreadRepository(session)
    async def chat_service(self, user_id:int, request:ChatRequest):
        result = await self.repository.required_owner(request.thread_id, user_id)
        if not result:
            raise ChatThreadNotFoundException()
        streams =await self.agent.astream_events(
            input={"messages":[HumanMessage(content=request.message)]},
            config={"configurable": {"thread_id": str(request.thread_id)}},
            version="v3"
        )

        async for event in streams:
            method = event['method']
            # 判断事件类型，可以是messages、interrupts等等
            if method == 'messages':
                data = event['params']['data'][0]
                if isinstance(data, AIMessage):
                    yield ServerSentEvent(data=data.text, event="message")
                elif data.get('delta') and data['delta'].get('text'):
                    yield ServerSentEvent(data=data['delta'].get('text'), event="message")

        yield ServerSentEvent(data="END", event="done")
