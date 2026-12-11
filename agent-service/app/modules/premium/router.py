from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.infra.database import get_session
from app.modules.premium.service import PremiumService
from app.modules.premium.schemas import PremiumCalculateRequest
from app.modules.premium.schemas import PremiumCalculateResponse

router = APIRouter(prefix = "/api/v1/premium", tags=["保费计算接口"])
def get_service(session:AsyncSession = Depends(get_session)) -> PremiumService:
    return PremiumService(session)
@router.post("/calculate",response_model=PremiumCalculateResponse)
async def calculate_premium(

    request: PremiumCalculateRequest,
    service: PremiumService = Depends(get_service)
):
    return await service.calculate_premium_service(request)
