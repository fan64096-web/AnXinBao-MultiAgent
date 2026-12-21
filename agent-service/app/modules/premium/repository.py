from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.modules.premium.models import ProductPricingBinding, InsurerApiAdapter, PremiumQuote
from app.modules.product.models import Product, ProductPricingSchema

class PremiumRepository:
    def __init__(self, session: AsyncSession):
        self.session = session
    async def find_active_pricing_config(
            self, product_id: int, scenario: str
    ):
        stmt = (
            select(ProductPricingBinding, ProductPricingSchema, InsurerApiAdapter, Product.target_group)
            .select_from(ProductPricingBinding)
            .join(Product, Product.id == ProductPricingBinding.product_id)
            .join(
                ProductPricingSchema,
                ProductPricingBinding.pricing_schema_id == ProductPricingSchema.id,
            )
            .join(
                InsurerApiAdapter,
                ProductPricingBinding.adapter_id == InsurerApiAdapter.id,
            )
            .where(
                ProductPricingBinding.product_id == product_id,
                ProductPricingSchema.scenario == scenario,
                ProductPricingBinding.status == "active",
                ProductPricingSchema.status == "active",
                InsurerApiAdapter.status == "active",
            )
        )
        result = await self.session.execute(stmt)
        return result.one_or_none()

    async def write_premium_quote(self,quote: PremiumQuote):
        self.session.add(quote)
        await self.session.flush()
        return quote
