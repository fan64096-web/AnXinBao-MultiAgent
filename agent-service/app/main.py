import sys
from contextlib import asynccontextmanager
from dashscope import close_shared_aio_session
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.agents.orchestrator import init_insurance_orchestrator
from app.core.exception import AppException
from app.core.logging import configure_logging, get_logger
from app.core.config import settings
import uvicorn



configure_logging(settings.logging.level)
logger = get_logger(__name__)
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"{settings.app.name}初始化中...")
    from app.infra.database import check_database, close_database
    from app.infra.checkpointer import init_checkpointer, close_checkpointer
    from app.rag import close_rag
    try:
        await check_database()
        checkpointer = await init_checkpointer()
        app.state.agent = init_insurance_orchestrator(checkpointer)
        yield
    finally:
        logger.info(f"{settings.app.name}关闭中...")
        close_rag()
        await close_checkpointer()
        await close_database()
        await close_shared_aio_session()
app = FastAPI(
    title=settings.app.name,
    debug=settings.app.debug,
    lifespan=lifespan,
)
from app.modules.product.router import router as product_router
from app.modules.user.router import router as user_router
from app.modules.chat_threads.router import router as chat_threads_router
from app.modules.premium.router import router as premium_router
from app.modules.policies.router import router as policies_router
from app.modules.insurance_plans.router import router as insurance_plans_router
from app.modules.claims.router import router as claims_router
from app.modules.claims.router import claim_guides_router
from app.modules.orders.router import router as orders_router
from app.modules.chat.router import router as chat_router

app.include_router(claim_guides_router)
app.include_router(policies_router)
app.include_router(insurance_plans_router)
app.include_router(premium_router)
app.include_router(claims_router)
app.include_router(orders_router)
app.include_router(chat_router)

app.include_router(user_router)
app.include_router(chat_threads_router)
app.include_router(product_router)

@app.get("/healthy",summary="健康检测接口")
async def healthy():
    logger.info("健康检测接口正常调用")
    return {"message": "I'm alive"}
@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc:AppException):
    logger.error(f"处理异常,返回路径{request.url},异常信息{exc}")
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
        },
    )
if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.app.host,
        port=settings.app.port,
        reload=False,
        loop="asyncio:SelectorEventLoop" if sys.platform == "win32" else "auto",
    )
