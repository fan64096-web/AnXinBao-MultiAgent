from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager

from app.modules.claims.models import Claim
from app.modules.policies.models import Policy
from sqlalchemy import select

from app.modules.product.models import Product


class ClaimsRepository:
    def __init__(self, session: AsyncSession):
        self.session = session
    async def get_claim_list(self, user_id: int, policy_id: UUID | None = None, status: str | None = None):
        condition = [Claim.user_id == user_id]
        if policy_id:
            condition.append(Policy.id == policy_id)
        if status:
            condition.append(Claim.status == status)
        stmt = (
            select(Claim, Policy)
            .select_from(Claim)
            .outerjoin(Policy, Claim.policy_id == Policy.id)
            .options(contains_eager(Claim.policy))
            .where(*condition)
        )

        result = await self.session.execute(stmt)
        return result.all()

    async def get_claim_detail(self, user_id: int, claim_id: UUID):
        stmt = (
            select(Claim, Policy)
            .select_from(Claim)
            .join(Policy, Claim.policy_id == Policy.id)
            .where(Claim.user_id == user_id, Claim.id == claim_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    async def get_claim_guide_by_id_repository(self, user_id: int, policy_id: UUID):
        stmt = select(Product, Policy).where(
            Product.id == Policy.product_id,
            Policy.id == policy_id,
            Policy.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.one_or_none()
