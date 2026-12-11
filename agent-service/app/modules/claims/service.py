from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.claims.exceptions import CLAIM_NOT_FOUND_Exception, POLICY_NOT_FOUND_Exception
from app.modules.claims.models import Claim
from app.modules.claims.repository import ClaimsRepository
from app.modules.claims.schemas import ClaimListResponse



class ClaimsService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = ClaimsRepository(session)
    async def get_claim_list_service(self, user_id: int, policy_id: UUID| None = None, status: str| None = None):
        rows = await self.repository.get_claim_list(user_id, policy_id, status)
        items =[]
        for claim, policy in rows:
            items.append(
                {
                    "id": claim.id,
                    "user_id": claim.user_id,
                    "policy_id": policy.id,
                    "claim_number": claim.claim_number,
                    "claim_type": claim.claim_type,
                    "amount": claim.amount,
                    "description": claim.description,
                    "status": claim.status,
                    "policy": policy,
                    "submitted_at": claim.submitted_at,
                    "updated_at": claim.updated_at
                }
            )
        return ClaimListResponse(items=items)
    async def get_claim_detail_service(self, user_id: int, claim_id: UUID) ->Claim:
        row = await self.repository.get_claim_detail(user_id, claim_id)
        if not row:
            raise CLAIM_NOT_FOUND_Exception()
        return row
    async def get_claim_guide_by_id_service(self, user_id: int, policy_id: UUID) :
        row = await self.repository.get_claim_guide_by_id_repository(user_id, policy_id)
        if not row:
            raise POLICY_NOT_FOUND_Exception()
        product, policy = row
        return {"policy_id": policy.id,
                "product_id": product.id,
                "product_name": product.name,
                "download_uri": "/api/v1/claim-guides/application-form",
                "steps": [
                    {
                        "title": "准备材料",
                        "description": "按保单责任和就诊情况准备理赔材料。"
                    },
                    {
                        "title": "联系承保公司",
                        "description": "商城仅提供指引，实际理赔申请由承保公司受理。"
                    }
                ],
                "materials": [
                    {
                        "name": "理赔申请书",
                        "required": "true",
                        "remark": "可下载教学版申请表参考填写。"
                    }
                ],
                "notes": [
                    "本商城不直接受理、审核或支付理赔。",
                    "具体材料、时效和结论以承保公司要求为准。"
                ]
                }
