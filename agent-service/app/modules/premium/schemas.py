from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.common.shemas import BaseSchema


class PremiumCalculateRequest(BaseSchema):
    """保费试算请求体"""

    product_id: int
    scenario: str = "premium_by_coverage"
    answers: dict[str, Any]


class PremiumBreakdownItem(BaseSchema):
    """一条保费明细"""

    item: str
    name: str
    premium: Decimal
    source: dict[str, Any]


class PremiumCalculateResponse(BaseSchema):
    """保费试算成功响应体"""

    quote_id: UUID
    product_id: int
    plan_code: str
    pricing_mode: str
    annual_premium: Decimal
    payment_frequency: str
    breakdown: list[PremiumBreakdownItem]
    warnings: list[str]
    expires_at: datetime
