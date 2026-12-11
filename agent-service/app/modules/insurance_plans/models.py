from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger, CheckConstraint, ForeignKey, Index, Integer,
    Numeric, String, Text, UniqueConstraint, text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.common.models import Base, CreateAtMixin, UpdateAtMixin
from app.modules.product.models import Product


class InsurancePlan(Base, CreateAtMixin, UpdateAtMixin):
    """一份保险方案"""

    __tablename__ = "insurance_plans"
    __table_args__ = (
        CheckConstraint(
            "annual_premium_budget IS NULL OR annual_premium_budget >= 0",
            name="chk_insurance_plans_budget",
        ),
        CheckConstraint(
            "status IN ('uninsured', 'applying', 'insured')",
            name="chk_insurance_plans_status",
        ),
        Index("idx_insurance_plans_user", "user_id", "status"),
    )

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid4
    )
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    plan_name: Mapped[str] = mapped_column(String(120))
    summary: Mapped[str | None] = mapped_column(Text)
    insured_profile: Mapped[dict[str, Any]] = mapped_column(
        JSONB, server_default=text("'{}'::jsonb")
    )
    annual_premium_budget: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    status: Mapped[str] = mapped_column(String(30), server_default="uninsured")

    items: Mapped[list[InsurancePlanItem]] = relationship(
        back_populates="plan",
        lazy="selectin",
        order_by="InsurancePlanItem.priority",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class InsurancePlanItem(Base, CreateAtMixin, UpdateAtMixin):
    """方案中的一项产品推荐"""

    __tablename__ = "insurance_plan_items"
    __table_args__ = (
        CheckConstraint("priority >= 1"),
        CheckConstraint(
            "annual_premium_budget IS NULL OR annual_premium_budget >= 0",
            name="chk_insurance_plan_items_budget",
        ),
        CheckConstraint(
            "status IN ('uninsured', 'insured')",
            name="chk_insurance_plan_items_status",
        ),
        UniqueConstraint(
            "plan_id", "product_id",
            name="uk_insurance_plan_items_plan_product",
        ),
        Index("idx_insurance_plan_items_plan", "plan_id", "status"),
    )

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid4
    )
    plan_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("insurance_plans.id", ondelete="CASCADE"),
    )
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    priority: Mapped[int] = mapped_column(Integer, server_default=text("1"))
    recommendation_reason: Mapped[str | None] = mapped_column(Text)
    annual_premium_budget: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    status: Mapped[str] = mapped_column(String(30), server_default="uninsured")

    plan: Mapped[InsurancePlan] = relationship(back_populates="items")
    product: Mapped[Product] = relationship(lazy="joined")

    @property
    def category(self) -> str:
        return self.product.category
