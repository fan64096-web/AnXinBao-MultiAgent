from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger, CheckConstraint, ForeignKey, Index, Numeric, String, text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.common.models import Base, CreateAtMixin, UpdateAtMixin


class Order(Base, CreateAtMixin, UpdateAtMixin):
    """投保订单"""

    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending_payment', 'pending_policy', "
            "'paid', 'completed', 'cancelled')",
            name="chk_orders_status",
        ),
        Index("idx_orders_user", "user_id"),
        Index("idx_orders_idempotency", "idempotency_key"),
    )

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid4
    )
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    thread_id: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))

    order_number: Mapped[str] = mapped_column(String(40), unique=True)
    confirmation_id: Mapped[str | None] = mapped_column(String(60), unique=True)
    idempotency_key: Mapped[str | None] = mapped_column(String(160), unique=True)
    idempotency_fingerprint: Mapped[str | None] = mapped_column(String(64))

    items: Mapped[list[dict[str, Any]] | None] = mapped_column(JSONB)
    quote_ids: Mapped[list[UUID]] = mapped_column(
        ARRAY(PG_UUID(as_uuid=True)),
        server_default=text("'{}'::uuid[]"),
    )
    total_premium: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    recommendation_snapshot: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(30), server_default="pending_payment")
