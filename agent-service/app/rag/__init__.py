
from langchain.embeddings import init_embeddings
from dotenv import load_dotenv
from langchain_milvus import Milvus, BM25BuiltInFunction

from app.core.config import settings
from app.rag.pipeline import RAGPipeline
from app.rag.retriever import ParentChunkRetriever

load_dotenv()


_embeddings = init_embeddings(
        "openai:qwen3.7-text-embedding-flash",
        api_key=settings.llm.dashscope_api_key,
        base_url=settings.llm.dashscope_base_url,
        dimensions=1024,
        chunk_size=10,
        check_embedding_ctx_length=False,
        model_kwargs={"encoding_format": "float"},
    )
_vector_store = Milvus(
        embedding_function=_embeddings,
        collection_name="insurance_collection",
        builtin_function=BM25BuiltInFunction(analyzer_params={"type": "chinese"}),
        vector_field=["dense", "sparse"],
        connection_args={
            "uri": settings.rag.milvus_url,
            "token": settings.rag.milvus_token,
        },

        auto_id=True,
)
pipeline = RAGPipeline(_vector_store)
retriever = ParentChunkRetriever(_vector_store)
def close_rag() -> None:
    """关闭RAG组件"""
    pipeline.close()
    _vector_store.client.close()
