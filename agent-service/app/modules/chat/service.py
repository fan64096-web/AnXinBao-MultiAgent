
from langchain_core.messages import HumanMessage, AIMessage
from langgraph.graph.state import CompiledStateGraph
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi.sse import ServerSentEvent
from langgraph.types import Command
from app.modules.chat_threads.exceptions import ChatThreadNotFoundException
from app.modules.chat_threads.repository import ChatThreadRepository
from app.modules.chat.schema import ChatRequest


class ChatService:
    def __init__(self, session: AsyncSession, agent: CompiledStateGraph):
        self.session = session
        self.agent = agent
        self.repository = ChatThreadRepository(session)

    async def chat_service(self, user_id: int, request: ChatRequest):
        result = await self.repository.required_owner(
            request.thread_id, user_id
        )
        if not result:
            raise ChatThreadNotFoundException()
        config = {
            "configurable": {
                "thread_id": str(request.thread_id),
                "user_id": user_id,
            }
        }

        # 获取当前会话状态
        snapshot = await self.agent.aget_state(config)

        # 1. 用户点击确认或拒绝
        if request.decision is not None:
            _input = Command(resume=request.decision)

        # 2. 存在待确认方案，但用户直接发送了消息
        elif snapshot.interrupts and request.message:
            _input = Command(
                resume={
                    "action": "reject",
                    "reject_reason": request.message
                }
            )

        # 3. 正常聊天
        elif request.message:
            _input = {
                "messages": [HumanMessage(content=request.message)]
            }

        else:
            raise ValueError("消息和确认结果不能同时为空")


        sent = False
        final = None

        async for part in self.agent.astream(
                _input,
                config=config,
                stream_mode=["messages", "custom", "updates"],
                subgraphs=True,
                version="v2",
        ):
            kind = part["type"]
            data = part["data"]

            # 1. 实时推送模型生成的文本
            if kind == "messages":
                msg, meta = data

                # 只允许面向用户的模型节点输出
                if meta.get("langgraph_node") not in {
                    "model",
                    "handle_chitchat",
                }:
                    continue

                if isinstance(msg, AIMessage) and msg.text:
                    sent = True
                    yield ServerSentEvent(
                        event="message",
                        data=msg.text,
                    )

            # 2. 推送工具返回的附加信息
            elif kind == "custom" and isinstance(data, dict):
                if data.get("type") == "additional_info":
                    yield ServerSentEvent(
                        event="additional_info",
                        data=data.get("data"),
                    )

            # 3. 获取主图最终回复，作为非流式回复的兜底
            elif kind == "updates" and not part["ns"]:
                if "__interrupt__" in data:
                    for item in data["__interrupt__"]:
                        yield ServerSentEvent(
                            data=item.value,
                            event="interrupt",
                        )
                    continue
                for update in data.values():
                    if isinstance(update, dict) and update.get("messages"):
                        final = update["messages"][-1]

        # 4. 处理固定问候语、人工客服等非模型回复
        if not sent and isinstance(final, AIMessage) and final.text:
            yield ServerSentEvent(
                event="message",
                data=final.text,
            )

        # 5. 通知前端流式输出结束
        yield ServerSentEvent(data="END", event="done")
