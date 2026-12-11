from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger, CheckConstraint, DateTime, ForeignKey,
    Index, Numeric, String, Text, func, text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.common.models import Base, UpdateAtMixin
from app.modules.policies.models import Policy


class Claim(Base, UpdateAtMixin):
    """理赔记录"""

    __tablename__ = "claims"
    __table_args__ = (
        CheckConstraint(
            "claim_type IN ('medical', 'accident', 'critical_illness', 'life')",
            name="chk_claims_type",
        ),
        CheckConstraint(
            "status IN ('submitted', 'reviewing', 'approved', 'rejected', 'paid')",
            name="chk_claims_status",
        ),
        Index("idx_claims_user", "user_id"),
        Index(
            "uk_claims_claim_number",
            "claim_number",
            unique=True,
            postgresql_where=text("claim_number IS NOT NULL"),
        ),
        Index(
            "idx_claims_user_policy_updated",
            "user_id", "policy_id", text("updated_at DESC"),
        ),
    )

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid4
    )
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    product_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("products.id")
    )
    policy_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("policies.id")
    )

    claim_number: Mapped[str | None] = mapped_column(String(60))
    claim_type: Mapped[str] = mapped_column(String(50))
    amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), server_default="submitted")
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    policy: Mapped[Policy | None] = relationship(lazy="joined")
