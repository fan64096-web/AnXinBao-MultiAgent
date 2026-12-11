from uuid import UUID

from fastapi import APIRouter
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Depends
from fastapi.responses import FileResponse

from app.core.config import APP_ROOT
from app.modules.claims.exceptions import ApplicationFormNotFoundException
from app.infra.database import get_session
from app.modules.claims.schemas import ClaimListQuery, ClaimListResponse, ClaimResponse
from app.modules.claims.service import ClaimsService
from app.modules.insurance_plans.router import get_current_user_id

router = APIRouter(prefix = "/api/v1/claims", tags=["理赔管理接口"])
def get_service(session:AsyncSession = Depends(get_session)) -> ClaimsService:
    return ClaimsService(session)
@router.get("",response_model=ClaimListResponse)
async def get_claim_list_by_user_id(
        status: str | None = None,
        policy_id: UUID | None = None,
        user_id: int = Depends(get_current_user_id),
        service: ClaimsService = Depends(get_service)):
    return await service.get_claim_list_service(user_id, policy_id, status)
@router.get("/{claim_id}", response_model=ClaimResponse)

async def get_claim_detail_by_user_id(
        claim_id: UUID,
        user_id: int = Depends(get_current_user_id),
        service: ClaimsService = Depends(get_service)):
    return await service.get_claim_detail_service(user_id, claim_id)




claim_guides_router = APIRouter(
    prefix="/api/v1/claim-guides",
    tags=["理赔指引"],
)
APPLICATION_FORM_PATH = APP_ROOT / "resources" / "claim-application-form.pdf"


@claim_guides_router.get(
    "/application-form",
    response_class=FileResponse,
    responses={
        200: {
            "description": "理赔申请表 PDF",
            "content": {
                "application/pdf": {
                    "schema": {"type": "string", "format": "binary"}
                }
            },
        },
        404: {"description": "理赔申请表文件不存在"},
    },
)
def download_claim_application_form():
    if not APPLICATION_FORM_PATH.is_file():
        raise ApplicationFormNotFoundException()

    return FileResponse(
        path=APPLICATION_FORM_PATH,
        media_type="application/pdf",
        filename="claim-application-form.pdf",
    )
@claim_guides_router.get("/{policy_id}")
async def get_claim_guide_by_id(
        policy_id: UUID,
        user_id: int = Depends(get_current_user_id),
        service: ClaimsService = Depends(get_service)):
    return await service.get_claim_guide_by_id_service(user_id, policy_id)
