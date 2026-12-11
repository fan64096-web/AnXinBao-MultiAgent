from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.insurance_plans.exception import PLAN_ITEM_NOT_FOUND_Exception
from app.modules.insurance_plans.models import InsurancePlanItem, InsurancePlan


class InsurancePlansRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def find_insurance_plans(self, user_id: int) -> list[InsurancePlan]:
        stmt = (
            select(InsurancePlan)
            .where(InsurancePlan.user_id == user_id)
            .order_by(InsurancePlan.updated_at.desc(), InsurancePlan.id)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    async def find_current_insurance_plan(self, user_id: int) -> InsurancePlan | None:
        stmt = (
            select(InsurancePlan).where(
                InsurancePlan.user_id == user_id,
                InsurancePlan.status.in_(["uninsured", "applying"])
            ).order_by(InsurancePlan.updated_at.desc(), InsurancePlan.id).limit(1)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    async def add_insurance_plan(self, insurance_plan: InsurancePlan) :
        self.session.add(insurance_plan)
        await self.session.flush()
        return insurance_plan
    async def find_insurance_plan_by_id(self, user_id: int, plan_id: UUID) -> InsurancePlan | None:
        stmt = (
            select(InsurancePlan)
            .where(InsurancePlan.user_id == user_id, InsurancePlan.id == plan_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    async def update_insurance_plan_item(self, user_id: int, plan_id:UUID, item_id:UUID) :
        stmt = (
            select(InsurancePlan,InsurancePlanItem)
            .select_from(InsurancePlan)
            .join(InsurancePlanItem, InsurancePlanItem.plan_id == InsurancePlan.id)
            .where(InsurancePlan.user_id == user_id,InsurancePlan.id == plan_id, InsurancePlanItem.id == item_id)
        )
        result = await self.session.execute(stmt)
        row = result.one_or_none()
        if row is None:
            raise PLAN_ITEM_NOT_FOUND_Exception()

        plan, item = row
        item.status = "insured"

        if all(plan_item.status == "insured" for plan_item in plan.items):
            plan.status = "insured"
        else:
            plan.status = "applying"

        await self.session.flush()
        return plan, item
