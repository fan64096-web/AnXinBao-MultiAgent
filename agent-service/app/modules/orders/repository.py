
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.modules.orders.models import Order
from uuid import UUID

from sqlalchemy import or_
from app.modules.premium.models import PremiumQuote


class OrdersRepository:
    def __init__(self, session: AsyncSession):
        self.session = session
    async def get_order_list_repository(self, user_id: int):
        result = await self.session.execute(select(Order).where(Order.user_id == user_id))
        return result.scalars().all()
    async def create_order_repository(self, order: Order):
        self.session.add(order)
        await self.session.flush()
        return order

    async def find_quotes(self, user_id: int, quote_ids: list[UUID]) -> list[PremiumQuote]:
        stmt = select(PremiumQuote).where(
            PremiumQuote.id.in_(quote_ids),
            or_(PremiumQuote.user_id == user_id, PremiumQuote.user_id.is_(None)),
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def find_order_by_key(self, user_id: int, key: str) -> Order | None:
        stmt = select(Order).where(
            Order.user_id == user_id,
            Order.idempotency_key == key,
        )
        return await self.session.scalar(stmt)

    async def find_order_by_order_id(self, order_id: UUID,user_id: int) -> Order | None:
        stmt = select(Order).where(
            Order.id == order_id,
            Order.user_id == user_id,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    async def update_order_status_repository(self, order_id: UUID,user_id: int):
        stmt = select(Order).where(
            Order.id == order_id,
            Order.user_id == user_id,
        )
        result = await self.session.execute(stmt)
        order = result.scalar_one_or_none()
        if order:
            order.status = "cancelled"
            await self.session.flush()
        return order
