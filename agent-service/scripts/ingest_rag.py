"""将所有产品的保险条款导入 RAG 知识库。"""

import asyncio
import sys
from contextlib import AsyncExitStack
from pathlib import Path

from dotenv import dotenv_values
from langchain.embeddings import init_embeddings
from langchain_milvus import BM25BuiltInFunction, Milvus

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import APP_ROOT, settings
from app.core.logging import configure_logging, get_logger
from app.infra.database import AsyncSessionFactory, close_database
from app.modules.product.service import ProductService
from app.rag.pipeline import RAGPipeline


logger = get_logger(__name__)


def create_vector_store() -> Milvus:
    # 直接读取项目 .env，避免继承的旧 Key 覆盖这里的配置。
    env = dotenv_values(APP_ROOT / ".env", interpolate=False)
    api_key = env.get("DASHSCOPE_API_KEY")
    base_url = env.get("DASHSCOPE_BASE_URL")
    if not api_key or not base_url:
        raise RuntimeError("请在项目 .env 中配置 DASHSCOPE_API_KEY 和 DASHSCOPE_BASE_URL")

    embeddings = init_embeddings(
        "openai:qwen3.7-text-embedding-flash",
        api_key=api_key,
        base_url=base_url,
        dimensions=1024,
        chunk_size=10,
        check_embedding_ctx_length=False,
        model_kwargs={"encoding_format": "float"},
    )
    return Milvus(
        embedding_function=embeddings,
        collection_name="insurance_collection",
        builtin_function=BM25BuiltInFunction(
            analyzer_params={"type": "chinese"}
        ),
        vector_field=["dense", "sparse"],
        connection_args={
            "uri": settings.rag.milvus_url,
            "token": settings.rag.milvus_token,
        },
        auto_id=True,
    )


async def main() -> None:
    configure_logging(settings.logging.level)
    async with AsyncExitStack() as resources:
        resources.push_async_callback(close_database)

        vector_store = create_vector_store()
        resources.callback(vector_store.client.close)

        pipeline = RAGPipeline(vector_store)
        resources.callback(pipeline.close)

        async with AsyncSessionFactory() as session:
            products = await ProductService(session).list_products(include_inactive=True)

        logger.info("开始构建RAG知识库", product_count=len(products))

        for index, product in enumerate(products, start=1):
            logger.info(
                "开始处理保险产品",
                progress=f"{index}/{len(products)}",
                product_id=product.id,
                product_name=product.name,
            )
            await pipeline.ingest(product)

        logger.info("RAG知识库构建完成", product_count=len(products))


if __name__ == "__main__":
    asyncio.run(main())
