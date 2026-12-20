
from langchain_milvus import Milvus
from pymilvus import Function, FunctionType
from dashscope import AioTextReRank
from app.core.config import settings
from app.core.logging import get_logger
from app.infra.database import AsyncSessionFactory
from app.rag.models import ParentChunk
from app.rag.repository import ParentChunkRepository

logger = get_logger(__name__)
def create_reranker() -> Function:
    return Function(
        name="rrf",
        input_field_names=[],
        function_type=FunctionType.RERANK,
        params={
            "reranker": "rrf",
            "k": 60,
        },
    )


class ParentChunkRetriever:
    def __init__(self, vector_store: Milvus):
        self.vector_store = vector_store
        logger.info("RAG Retriever 初始化完成✅️")
    async def retrieve(self, query: str,product_id: int ,k: int = 5)-> list[ParentChunk]:
        # 1. 混合检索，召回20个候选子块
        child_chunks = await self.vector_store.asimilarity_search(
            query=query,
            k=20,
            fetch_k=20,
            expr=f"product_id == {product_id}",
            reranker=create_reranker(),
        )

        if not child_chunks:
            return []

        # 2. 使用阿里云模型进行语义重排序
        try:
            result = await AioTextReRank.call(
                model="qwen3.7-text-rerank",
                api_key=settings.llm.dashscope_api_key,
                query=query,
                documents=[doc.page_content for doc in child_chunks],
                top_n=min(k, len(child_chunks)),
                return_documents=False,
            )

            if result.status_code != 200:
                raise RuntimeError(result.message)

            child_chunks = [
                child_chunks[item.index]
                for item in result.output.results
            ]

        except Exception as e:
            logger.warning("重排序失败，使用RRF排序结果", error=str(e))
            child_chunks = child_chunks[:k]
        parent_ids = list(
            dict.fromkeys(
                child.metadata["parent_id"] for child in child_chunks
            )
        )
        if not parent_ids:
            return []
        async with AsyncSessionFactory() as session:
            repository = ParentChunkRepository(session)
            parents = await repository.list_by_ids(parent_ids)

        parent_chunk_map = {str(parent.id): parent for parent in parents}
        return [parent_chunk_map[id] for id in parent_ids]
