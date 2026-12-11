from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timezone
from uuid import uuid4

from app.modules.policies.models import Policy
from app.modules.policies.repository import PoliciesRepository
from app.modules.insurance_plans.exception import INSURANCE_PLAN_NOT_FOUND_Exception, PLAN_ITEM_NOT_FOUND_Exception
from app.modules.insurance_plans.models import InsurancePlan, InsurancePlanItem
from app.modules.insurance_plans.repository import InsurancePlansRepository
from app.modules.insurance_plans.schemas import InsurancePlanListResponse, SaveCurrentInsurancePlanRequest
from typing import Any
from app.modules.insurance_plans.schemas import InsurancePlanItemRequest

class InsurancePlansService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.policies_repository = PoliciesRepository(session)
        self.repository = InsurancePlansRepository(session)

    async def find_insurance_plans_service(self, user_id: int) -> InsurancePlanListResponse:
        plans = await self.repository.find_insurance_plans(user_id)
        return InsurancePlanListResponse(items=plans)
    async def find_current_insurance_plan_service(self, user_id: int) -> InsurancePlan:
        plan = await self.repository.find_current_insurance_plan(user_id)
        if plan is None:
            raise INSURANCE_PLAN_NOT_FOUND_Exception
        return plan
    async def add_insurance_plan_service(self,user_id: int,
    plan_name: str,
    items: list[InsurancePlanItemRequest],
    summary: str | None = None,
    insured_profile: dict[str, Any] | None = None)-> InsurancePlan:
        async with self.session.begin():
            insurance_plan = InsurancePlan(
            user_id=user_id,
            plan_name=plan_name,
            summary=summary,
            insured_profile=insured_profile or {})
            for item in items:
                insurance_plan.items.append(
                    InsurancePlanItem(
                        product_id=item.product_id,
                        priority=item.priority,
                        recommendation_reason=item.recommendation_reason,
                        annual_premium_budget=item.annual_premium_budget,
                    )
                )
            await self.repository.add_insurance_plan(insurance_plan)
            return await self.session.get(
                InsurancePlan,
                insurance_plan.id,
                populate_existing=True,
            )

    async def find_plan_by_id_service(self, user_id: int, plan_id: UUID) -> InsurancePlan:
        plan = await self.repository.find_insurance_plan_by_id(user_id, plan_id)
        if plan is None:
            raise INSURANCE_PLAN_NOT_FOUND_Exception()
        return plan
    async def update_plan_item_service(self, user_id: int, plan_id: UUID, item_id: UUID) -> InsurancePlan:
        async with self.session.begin():
            plan,item = await self.repository.update_insurance_plan_item(user_id,plan_id, item_id)
            application_no = f"PLAN-ITEM-{item.id}"
            existing_policy = await self.policies_repository.find_by_application_no(application_no)

            if existing_policy is None:
                now = datetime.now(timezone.utc)
                policy = Policy(
                    user_id=plan.user_id,
                    product_id=item.product_id,
                    application_no=application_no,
                    policy_number=f"POL-{uuid4().hex}",
                    status="active",
                    effective_at=now,
                    issued_at=now,
                    policy_snapshot={
                        "plan_id": str(plan.id),
                        "plan_item_id": str(item.id),
                        "plan_name": plan.plan_name,
                        "product_name": item.product.name,
                        "recommendation_reason": item.recommendation_reason,
                    },
                )
                await self.policies_repository.add_policy(policy)

            await self.session.refresh(plan, attribute_names=["updated_at"])

        return plan
