from sqlalchemy.ext.asyncio import AsyncSession
from decimal import Decimal
from app.modules.product.repository import ProductRepository
from .exception import PRODUCT_NOT_FOUND_EXCEPTION, PRICING_SCHEMA_NOT_FOUND_EXCEPTION
from .models import Product, ProductPricingSchema


class ProductService:
    def __init__(self, session:AsyncSession):
        self.session = session
        self.repository = ProductRepository(session)
    async def list_products(
        self, category: str | None = None, *, include_inactive: bool = False
    ):
        return await self.repository.find_by_category(
            category, include_inactive=include_inactive
        )
    async def list_categories(self, categories:list[str],
                              limit_per_category: int,
                              premium_min:Decimal|None=None)->list[Product]:
        candidate_products: list[Product] = []
        for category in categories:
            products = await self.repository.find_limited_by_category(category, limit_per_category, premium_min)
            candidate_products.extend(products)
        return candidate_products
    async def get_product_service(self, id:int)->Product:

        product =  await self.repository.find_by_id(id)
        if not product:
            raise PRODUCT_NOT_FOUND_EXCEPTION()
        return product
    async def get_product_pricing_schema_service(self, id:int)->ProductPricingSchema:
        product =  await self.repository.find_Pricing_schema_by_id(id)
        if not product:
            raise PRICING_SCHEMA_NOT_FOUND_EXCEPTION()
        return product
