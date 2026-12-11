
from langchain_milvus import Milvus
from pymilvus import Function, FunctionType

from app.core.logging import get_logger
from app.infra.database import AsyncSessionFactory
from app.rag.models import ParentChunk
from app.rag.repository import ParentChunkRepository

logger = get_logger(__name__)
def create_reranker(query: str)->Function:
    return Function(
        name="dashscope_semantic_search",
        input_field_names=["text"],
        function_type=FunctionType.RERANK,
        params={
            "reranker": "model",
            "provider": "ali",
            "model_name": "qwen3.7-text-rerank",
            "queries": [query],
            "max_client_batch_size": 5,
        },
    )


class ParentChunkRetriever:
    def __init__(self, vector_store: Milvus):
        self.vector_store = vector_store
        logger.info("RAG Retriever 初始化完成✅️")
    async def retrieve(self, query: str,product_id: int ,k: int = 5)-> list[ParentChunk]:
        child_chunks = await self.vector_store.asimilarity_search(
            query=query,
            k=k,
            fetch_k=10,
            expr=f"product_id == {product_id}",
            reranker = create_reranker(query)
        )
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
