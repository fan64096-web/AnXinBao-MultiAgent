from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.common.shemas import BaseSchema


class OrderResponse(BaseSchema):
    """一笔订单，列表和详情都可以复用"""

    id: UUID
    user_id: int
    thread_id: UUID | None
    order_number: str
    confirmation_id: str | None
    idempotency_key: str | None

    items: list[dict[str, Any]]
    quote_ids: list[UUID]
    total_premium: Decimal
    recommendation_snapshot: dict[str, Any] | None

    status: str
    created_at: datetime
    updated_at: datetime


class OrderListResponse(BaseSchema):
    """GET /api/v1/orders 的完整响应"""

    items: list[OrderResponse]
from pydantic import AliasChoices, Field


class OrderCreateRequest(BaseSchema):
    """创建投保订单的请求体"""

    quote_ids: list[UUID] = Field(
        default_factory=list,
        validation_alias=AliasChoices("quote_ids", "quoteIds"),
    )
    idempotency_key: str | None = Field(default=None, max_length=160)
    thread_id: UUID | None = Field(
        default=None,
        validation_alias=AliasChoices("thread_id", "threadId"),
    )
    confirmation_id: str | None = Field(default=None, max_length=60)
    items: list[dict[str, Any]] | None = None
    recommendation_snapshot: dict[str, Any] | None = None
