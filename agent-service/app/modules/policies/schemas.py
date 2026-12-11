from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.common.shemas import BaseSchema
from app.modules.insurance_plans.schemas import PlanProductResponse


class PolicyResponse(BaseSchema):
    """一张保单，列表和详情接口都可以复用"""

    id: UUID
    user_id: int
    product_id: int
    policy_number: str
    application_no: str | None
    status: str

    effective_at: datetime
    expires_at: datetime | None

    holder_name: str | None
    insured_name: str | None
    insured_id_no_masked: str | None
    insured_phone: str | None

    coverage_amount: Decimal | None
    premium_amount: Decimal | None
    payment_frequency: str | None

    beneficiary: dict[str, Any] | None
    policy_snapshot: dict[str, Any] | None
    coverage_snapshot: dict[str, Any] | None

    product: PlanProductResponse


class PolicyListResponse(BaseSchema):
    """GET /api/v1/policies 的完整响应"""

    items: list[PolicyResponse]
