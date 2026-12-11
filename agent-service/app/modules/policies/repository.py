from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.modules.policies.models import Policy
from app.modules.product.models import Product


class PoliciesRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def find_by_application_no(self, application_no: str) -> Policy | None:
        stmt = select(Policy).where(Policy.application_no == application_no)
        return await self.session.scalar(stmt)

    async def add_policy(self, policy: Policy) -> None:
        self.session.add(policy)
        await self.session.flush()
    async def query_policy_list(self, user_id: int, status: str):
        condition = [Policy.user_id == user_id, Product.id == Policy.product_id]
        if status != "all":
            condition.append(Policy.status == status)
        stmt = select(Policy, Product).where(*condition)
        result = await self.session.execute(stmt)
        return result.all()
    async def query_policy_by_id(self, user_id: int, policy_id: UUID) :
        stmt = select(Policy, Product).where(
            Policy.user_id == user_id,
            Policy.id == policy_id,
            Product.id == Policy.product_id)
        result = await self.session.execute(stmt)
        return result.one_or_none()
