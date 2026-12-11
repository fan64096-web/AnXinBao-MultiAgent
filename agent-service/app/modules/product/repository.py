from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.product.models import Product, ProductPricingSchema
from sqlalchemy import select
from decimal import Decimal

class ProductRepository:
    def __init__(self, session:AsyncSession):
        self.session = session
    async def find_by_category(
        self, category: str | None = None, *, include_inactive: bool = False
    ):
        conditions = []
        if not include_inactive:
            conditions.append(Product.status == "active")
        if category:
            conditions.append(Product.category == category)
        products = await self.session.scalars(
            select(Product).where(*conditions).order_by(Product.id.asc())
        )
        return products.all()
    async def find_limited_by_category(self,category:str, limit:int,premium_min:Decimal|None=None)->list[Product]:
        conditions=[Product.status == "active", Product.category == category]
        if premium_min is not None:
            conditions.append(Product.min_premium < premium_min)
        products = await self.session.scalars(
            select(Product).where(*conditions)
            .order_by(Product.min_premium.asc().nullslast(),Product.id.asc())
            .limit(limit)
        )
        return list(products.all())
    async def find_by_id(self, id:int)->Product|None:
        product = await self.session.scalar(
            select(Product).where(Product.id == id, Product.status == "active")
        )
        return product
    async def find_Pricing_schema_by_id(self, id:int)->ProductPricingSchema|None:
        product_pricing = await self.session.scalar(
            select(ProductPricingSchema).where(
                ProductPricingSchema.product_id == id, ProductPricingSchema.status == "active"
            ))
        return product_pricing
