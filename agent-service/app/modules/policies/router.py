from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra.database import get_session
from app.modules.insurance_plans.router import get_current_user_id
from app.modules.policies.schemas import PolicyListResponse, PolicyResponse
from app.modules.policies.service import PoliciesService

router = APIRouter(prefix = "/api/v1/policies", tags=["保单接口"])
def get_service(session:AsyncSession = Depends(get_session)) -> PoliciesService:
    return PoliciesService(session)
@router.get("",response_model=PolicyListResponse)
async def get_policy(
        status: str = "active",
        user_id: int = Depends(get_current_user_id),
        service: PoliciesService = Depends(get_service)
):
    results = await service.get_policy_list_service(user_id, status)
    return results
@router.get("/{policy_id}",response_model=PolicyResponse)
async def get_policy_by_id(
        policy_id: UUID,
        user_id: int = Depends(get_current_user_id),
        service: PoliciesService = Depends(get_service)
):
    results = await service.get_policy_by_id_service(user_id, policy_id)
    return results
