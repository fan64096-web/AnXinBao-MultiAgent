from fastapi.encoders import jsonable_encoder
from langchain.tools import tool
from decimal import Decimal

from app.infra.database import AsyncSessionFactory
from app.modules.product.models import Product
from app.modules.product.service import ProductService


@tool
async def query_candidate_products(
    categories: list[str],
    premium_min: Decimal | None = None,
    limit_per_category: int = 5
):
    """
        根据险种和保费条件查询可用于推荐的候选保险产品。当用户咨询具体保险产品或需要保险产品推荐时使用。

        Args:
            categories: 产品分类列表，可选值为 medical、critical_illness、life、accident。
            premium_min: 最低保费上限，可选参数，只返回最低保费小于该值的产品。
            limit_per_category: 每个险种最多返回的产品数量，可选参数，默认5。
        """
    async with AsyncSessionFactory() as session:
        service = ProductService(session)
        products: list[Product] = await service.list_categories(
            categories,
            limit_per_category,
            premium_min
        )
        return jsonable_encoder(products)
@tool
async def query_product_clause(query: str, k: int, product_id: int):
    """查询指定保险产品的条款内容。

    Args:
        query: 需要从保险条款中查询的问题。
        k: 返回的条款内容数量。
        product_id: 保险产品ID。
    """
    from app.rag import retriever
    chunks = await retriever.retrieve(query, product_id, k)
    if not chunks:
        return "没有查询到相关保险条款。"
    return [
    f"section_path: {chunk.section_path}\ncontent: {chunk.content}"
    for chunk in chunks
    ]
