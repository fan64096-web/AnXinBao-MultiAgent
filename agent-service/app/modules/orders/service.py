from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.orders.models import Order
from app.modules.orders.repository import OrdersRepository
from app.modules.orders.schemas import OrderListResponse, OrderCreateRequest
from decimal import Decimal
from uuid import UUID, uuid4


from app.modules.orders.exception import QuoteNotFoundException, OrderConflictException, ORDER_NOT_FOUND_EXCEPTION


class OrdersService:
    def __init__(self, session:AsyncSession):
        self.session = session
        self.repository = OrdersRepository(session)
    async def get_order_list_service(self, user_id: int):
        rows = await self.repository.get_order_list_repository(user_id)
        return OrderListResponse(items=rows)
    async def create_order_service(self, user_id:int,request: OrderCreateRequest):
        async with self.session.begin():
            if request.idempotency_key:
                existing = await self.repository.find_order_by_key(
                    user_id, request.idempotency_key
                )
                if existing is not None:
                    return existing
            quotes = await self.repository.find_quotes(user_id, request.quote_ids)
            if not quotes or len(quotes) != len(request.quote_ids):
                raise QuoteNotFoundException()

            # 3. 算总价；前端没传订单项时，用报价生成
            total_premium = sum((q.total_premium for q in quotes), Decimal("0.00"))
            items = request.items
            if items is None:
                items = [
                    {"quote_id": str(q.id), "product_id": q.product_id}
                    for q in quotes
                ]
            order = Order(
                user_id=user_id,
                order_number=f"ORD-{uuid4().hex}",
                quote_ids=request.quote_ids,
                items=items,
                total_premium=total_premium,
                idempotency_key=request.idempotency_key,
                thread_id=request.thread_id,
                confirmation_id=request.confirmation_id,
                recommendation_snapshot=request.recommendation_snapshot,
            )
            return await self.repository.create_order_repository(order)

    async def find_order_by_order_id_service(self, order_id: UUID, user_id: int):
        row = await self.repository.find_order_by_order_id(order_id, user_id)
        if row is None:
            raise ORDER_NOT_FOUND_EXCEPTION()
        return row
    async def cancel_order_service(self, order_id: UUID, user_id: int):
        async with self.session.begin():
            row = await self.repository.update_order_status_repository(order_id, user_id)
            if row is None:
                raise ORDER_NOT_FOUND_EXCEPTION()
            return row
