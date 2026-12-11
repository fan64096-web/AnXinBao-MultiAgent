from uuid import UUID

from fastapi import APIRouter, Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession


from app.modules.insurance_plans.schemas import CurrentInsurancePlanResponse, SaveCurrentInsurancePlanRequest
from app.modules.insurance_plans.service import InsurancePlansService
from app.infra.database import get_session
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import settings
from app.modules.insurance_plans.exception import UNAUTHORIZED_Exception

bearer = HTTPBearer(auto_error=False)


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> int:
    if credentials is None:
        raise UNAUTHORIZED_Exception()

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.app.jwt_secret,
            algorithms=["HS256"],
            options={"require": ["sub", "exp", "token_use"]},
        )
        if payload["token_use"] != "access":
            raise UNAUTHORIZED_Exception()

        return int(payload["sub"])
    except (jwt.InvalidTokenError, ValueError, TypeError) as exc:
        raise UNAUTHORIZED_Exception() from exc
router = APIRouter(prefix = "/api/v1/insurance-plans", tags=["保险方案接口"])
def get_service(session:AsyncSession = Depends(get_session)) -> InsurancePlansService:
    return InsurancePlansService(session)
@router.get("")
async def get_insurance_plans(
        user_id: int = Depends(get_current_user_id),
        service: InsurancePlansService = Depends(get_service)):
    return await service.find_insurance_plans_service(user_id)
@router.get("/current", response_model=CurrentInsurancePlanResponse)
async def get_current_insurance_plan(
        user_id: int = Depends(get_current_user_id),
        service: InsurancePlansService = Depends(get_service)):
    return await service.find_current_insurance_plan_service(user_id)
@router.put("/current", response_model=CurrentInsurancePlanResponse)
async def update_current_insurance_plan(
        request: SaveCurrentInsurancePlanRequest,
        user_id: int = Depends(get_current_user_id),
        service: InsurancePlansService = Depends(get_service),
):
    return await service.add_insurance_plan_service(
        user_id,
        request.plan_name,
        request.items,
        request.summary,
        request.insured_profile)
@router.get("/{plan_id}", response_model=CurrentInsurancePlanResponse)
async def get_insurance_plan(
        plan_id: UUID,
        user_id: int = Depends(get_current_user_id),
        service: InsurancePlansService = Depends(get_service)):
    return await service.find_plan_by_id_service(user_id, plan_id)
@router.patch("/{plan_id}/items/{item_id}/insured", response_model=CurrentInsurancePlanResponse)
async def update_insured_status(
        plan_id: UUID,
        item_id: UUID,
        user_id: int = Depends(get_current_user_id),
        service: InsurancePlansService = Depends(get_service)):
    return await service.update_plan_item_service(user_id, plan_id ,item_id)
