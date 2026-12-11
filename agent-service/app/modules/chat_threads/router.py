from typing import Annotated
from uuid import UUID

from fastapi import Header,Depends, Response, status
from fastapi import Request

from app.infra.database import get_session
from app.modules.chat_threads.schemas import ChatThreadCreate, ChatThreadResponse, ChatHistoryResponse
from app.modules.chat_threads.service import ChatThreadService
from fastapi.routing import APIRouter
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix = "/api/v1/chat-threads", tags=["会话管理接口"])
def get_service(
        http_request: Request,
        session:AsyncSession = Depends(get_session),
) -> ChatThreadService:
    return ChatThreadService(session, http_request.app.state.agent)
@router.post("",response_model=ChatThreadResponse)
async def create_chat_thread(
        user_id: Annotated[int, Header(alias="X-User-Id")],
        request: ChatThreadCreate,
        service: ChatThreadService = Depends(get_service),
):
    return await service.add(user_id, request.title)
@router.get("",response_model=list[ChatThreadResponse])
async def list_chat_threads(
        user_id: Annotated[int, Header(alias="X-User-Id")],
        service: ChatThreadService = Depends(get_service),
):
    return await service.list_by_user_id(user_id)
@router.patch("/{thread_id}",response_model=ChatThreadResponse)
async def update_chat_thread(
        thread_id: UUID,
        user_id: Annotated[int, Header(alias="X-User-Id")],
        request: ChatThreadCreate,
        service: ChatThreadService = Depends(get_service),
):
    return await service.rename(thread_id, user_id, request.title)
@router.delete("/{thread_id}",response_model=ChatThreadResponse)
async def delete_chat_thread(
        thread_id: UUID,
        user_id: Annotated[int, Header(alias="X-User-Id")],
        service: ChatThreadService = Depends(get_service),
):
    await service.delete_thread(thread_id, user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
@router.get("/{thread_id}/messages", response_model=ChatHistoryResponse)
async def get_chat_history(
        thread_id: UUID,
        user_id: Annotated[int, Header(alias="X-User-Id")],
        service: ChatThreadService = Depends(get_service),
):
    return await service.get_history_service(user_id,thread_id)
