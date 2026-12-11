from fastapi import APIRouter, Depends, Response, Cookie
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token,create_refresh_token,REFRESH_TTL
from app.infra.database import get_session
from app.modules.user.service import UserService
from app.modules.user.schemas import RegisterRequest, LoginRequest
from app.modules.user.schemas import RegisterResponse

router = APIRouter(prefix="/api/v1/auth",tags=["用户认证的相关接口"])
def get_user_service(session:AsyncSession = Depends(get_session)):
    service =  UserService(session)
    yield service
@router.post("/register", response_model=RegisterResponse)
async def register(request: RegisterRequest,service: UserService=Depends(get_user_service)):
    user = await service.register_user_service(request.username, request.email, request.password)
    return {"access_token": create_access_token(user.id), "user": user}
@router.post("/login", response_model=RegisterResponse)
async def login(request: LoginRequest,response: Response,service: UserService=Depends(get_user_service)):
    user = await service.login_user_service(request.username, request.password)
    set_refresh_cookie(response, user.id)
    return {"access_token": create_access_token(user.id), "user": user}

def set_refresh_cookie(response: Response, user_id: int) -> None:
    response.set_cookie(
        key="refresh_token",
        value=create_refresh_token(user_id),
        max_age=int(REFRESH_TTL.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=False,  # 本地 HTTP 调试，HTTPS 部署时改为 True
        path="/api/v1/auth",
    )

@router.post("/refresh", response_model=RegisterResponse)
async def refresh(
    response: Response,
    refresh_token: str | None = Cookie(default=None),
    service: UserService = Depends(get_user_service),
):
    user = await service.refresh_user(refresh_token)
    set_refresh_cookie(response, user.id)
    return {"access_token": create_access_token(user.id), "user": user}
@router.post("/logout")
async def logout(response: Response) -> dict[str, bool]:
    response.delete_cookie(
        key="refresh_token",
        path="/api/v1/auth",
    )
    return {"ok": True}
