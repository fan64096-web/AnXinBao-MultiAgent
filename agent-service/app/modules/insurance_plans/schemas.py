from decimal import Decimal
from typing import Any
from uuid import UUID

from app.common.shemas import BaseSchema
from datetime import datetime



class PlanProductResponse(BaseSchema):
    """方案项里的产品摘要"""

    id: int
    name: str
    category: str


class InsurancePlanItemResponse(BaseSchema):
    """一份方案里的单个方案项"""

    id: UUID
    plan_id: UUID
    product_id: int
    category: str
    priority: int
    recommendation_reason: str | None
    annual_premium_budget: Decimal | None
    status: str
    product: PlanProductResponse


class InsurancePlanResponse(BaseSchema):
    """列表里的一份保险方案"""

    id: UUID
    user_id: int
    plan_name: str
    summary: str | None
    budget_note: str | None = None
    insured_profile: dict[str, Any] | None
    status: str
    annual_premium_budget: Decimal | None
    version: int = 1
    items: list[InsurancePlanItemResponse]


class InsurancePlanListResponse(BaseSchema):
    """GET /api/v1/insurance-plans 的完整响应"""

    items: list[InsurancePlanResponse]
class CurrentInsurancePlanResponse(InsurancePlanResponse):
    """当前保险方案的完整响应"""

    created_at: datetime
    updated_at: datetime
from pydantic import Field


class InsurancePlanItemRequest(BaseSchema):
    """保存方案时提交的一项产品"""

    product_id: int
    category: str
    priority: int = Field(default=1, ge=1)
    recommendation_reason: str | None = None
    annual_premium_budget: Decimal | None = Field(default=None, ge=0)


class SaveCurrentInsurancePlanRequest(BaseSchema):
    """保存当前保险方案的请求体"""

    plan_name: str = Field(max_length=120)
    summary: str | None = None
    budget_note: str | None = None
    insured_profile: dict[str, Any] | None = None
    items: list[InsurancePlanItemRequest]
