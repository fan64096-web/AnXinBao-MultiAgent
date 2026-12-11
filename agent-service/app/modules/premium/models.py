from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.common.models import Base, CreateAtMixin, UpdateAtMixin


class InsurerApiAdapter(Base, CreateAtMixin, UpdateAtMixin):
    """保险公司接口适配器"""

    __tablename__ = "insurer_api_adapters"
    __table_args__ = (
        CheckConstraint(
            "adapter_type IN ('mock', 'http')",
            name="chk_insurer_api_adapters_type",
        ),
        CheckConstraint(
            "status IN ('active', 'inactive')",
            name="chk_insurer_api_adapters_status",
        ),
    )

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True)
    insurer_code: Mapped[str] = mapped_column(String(80), unique=True)
    adapter_type: Mapped[str] = mapped_column(String(40))
    adapter_name: Mapped[str] = mapped_column(String(120))
    base_url: Mapped[str | None] = mapped_column(String(500))
    auth_type: Mapped[str] = mapped_column(String(40), server_default="none")
    config: Mapped[dict[str, Any]] = mapped_column(
        JSONB, server_default=text("'{}'::jsonb")
    )
    status: Mapped[str] = mapped_column(String(20), server_default="active")


class ProductPricingBinding(Base, CreateAtMixin, UpdateAtMixin):
    """产品与试算模板、保险公司适配器的绑定"""

    __tablename__ = "product_pricing_bindings"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'inactive')",
            name="chk_product_pricing_bindings_status",
        ),
        Index("idx_product_pricing_bindings_product", "product_id", "status"),
    )

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    pricing_schema_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("product_pricing_schemas.id")
    )
    adapter_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("insurer_api_adapters.id")
    )

    external_product_code: Mapped[str] = mapped_column(String(120))
    api_code: Mapped[str] = mapped_column(String(120))
    field_mapping: Mapped[dict[str, Any]] = mapped_column(
        JSONB, server_default=text("'{}'::jsonb")
    )
    response_mapping: Mapped[dict[str, Any]] = mapped_column(
        JSONB, server_default=text("'{}'::jsonb")
    )
    mock_config: Mapped[dict[str, Any]] = mapped_column(
        JSONB, server_default=text("'{}'::jsonb")
    )
    status: Mapped[str] = mapped_column(String(20), server_default="active")


class PremiumQuote(Base, CreateAtMixin):
    """一次保费试算的报价记录"""

    __tablename__ = "premium_quotes"
    __table_args__ = (
        CheckConstraint(
            "pricing_mode IN "
            "('table', 'demo_formula', 'mock_adapter', 'insurer_api', 'local_fallback')",
            name="chk_premium_quotes_pricing_mode",
        ),
        Index("idx_premium_quotes_user", "user_id"),
    )

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid4
    )
    user_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))

    request_params: Mapped[dict[str, Any]] = mapped_column(JSONB)
    result: Mapped[dict[str, Any]] = mapped_column(JSONB)
    total_premium: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    pricing_mode: Mapped[str] = mapped_column(String(30))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    pricing_schema_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("product_pricing_schemas.id")
    )
    schema_version: Mapped[str | None] = mapped_column(String(80))
    adapter_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("insurer_api_adapters.id")
    )
    answers: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    external_request: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    external_response: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
