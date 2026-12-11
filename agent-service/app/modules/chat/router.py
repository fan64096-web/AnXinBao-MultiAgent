from fastapi import APIRouter, Depends
from fastapi.sse import EventSourceResponse, ServerSentEvent
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra.database import get_session
from app.modules.chat.schema import ChatRequest
from app.modules.chat.service import ChatService
from app.modules.insurance_plans.router import get_current_user_id
from fastapi import Request
router = APIRouter(prefix="/api/v1/chat", tags=["与AI对话接口"])
def get_chat_service(
        http_request: Request,
        session: AsyncSession=Depends(get_session),
):
    return ChatService(session, http_request.app.state.agent)
@router.post("", response_class=EventSourceResponse)
async def chat(request: ChatRequest,
               service: ChatService = Depends(get_chat_service),
               user_id: int = Depends(get_current_user_id),
               ):
    async for chunk in service.chat_service(user_id, request):
        yield chunk
