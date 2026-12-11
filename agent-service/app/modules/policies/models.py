from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger, CheckConstraint, DateTime, ForeignKey,
    Index, Numeric, String, text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.common.models import Base, CreateAtMixin, UpdateAtMixin


class Policy(Base, CreateAtMixin, UpdateAtMixin):
    """教学保单"""

    __tablename__ = "policies"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'active', 'expired', 'terminated')",
            name="chk_policies_status",
        ),
        Index(
            "uk_policies_application_no",
            "application_no",
            unique=True,
            postgresql_where=text("application_no IS NOT NULL"),
        ),
        Index(
            "idx_policies_user_status_effective",
            "user_id", "status", text("effective_at DESC"),
        ),
    )

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid4
    )
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))

    policy_number: Mapped[str] = mapped_column(String(60), unique=True)
    application_no: Mapped[str | None] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(20), server_default="active")

    effective_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    issued_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    holder_name: Mapped[str | None] = mapped_column(String(80))
    insured_name: Mapped[str | None] = mapped_column(String(80))
    insured_id_no_masked: Mapped[str | None] = mapped_column(String(40))
    insured_phone: Mapped[str | None] = mapped_column(String(40))

    coverage_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    premium_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    payment_frequency: Mapped[str | None] = mapped_column(String(30))

    beneficiary: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    policy_snapshot: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    coverage_snapshot: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
