from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra.database import get_session
from app.modules.insurance_plans.router import get_current_user_id
from app.modules.orders.schemas import OrderListResponse, OrderResponse, OrderCreateRequest
from app.modules.orders.service import OrdersService

router = APIRouter(prefix = "/api/v1/orders", tags=["订单接口"])
def get_service(session:AsyncSession = Depends(get_session)) -> OrdersService:
    return OrdersService(session)
@router.get("",response_model=OrderListResponse)
async def get_order_list(
        service:OrdersService = Depends(get_service),
        user_id: int = Depends(get_current_user_id),
):
    return await service.get_order_list_service(user_id)
@router.post("",response_model=OrderResponse)
async def create_order(
        request: OrderCreateRequest,
        service:OrdersService = Depends(get_service),
        user_id: int = Depends(get_current_user_id),
):
    return await service.create_order_service(user_id, request)
@router.get("/{order_id}",response_model=OrderResponse)
async def get_order(
        order_id: UUID,
        service:OrdersService = Depends(get_service),
        user_id: int = Depends(get_current_user_id),
):
    return await service.find_order_by_order_id_service(order_id, user_id)
@router.post("/{order_id}/cancel",response_model=OrderResponse)
async def cancel_order(
        order_id: UUID,
        service:OrdersService = Depends(get_service),
        user_id: int = Depends(get_current_user_id),
):
    return await service.cancel_order_service(order_id, user_id)
