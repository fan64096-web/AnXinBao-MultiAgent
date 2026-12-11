from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import computed_field

from app.common.shemas import BaseSchema


ClaimStatus = Literal["submitted", "reviewing", "approved", "rejected", "paid"]


class ClaimListQuery(BaseSchema):
    """GET /api/v1/claims 的查询参数"""

    policy_id: UUID | None = None
    status: ClaimStatus | None = None


class ClaimPolicyResponse(BaseSchema):
    """理赔记录里的保单摘要"""

    id: UUID
    policy_number: str


STATUS_MESSAGES = {
    "submitted": "已提交，等待受理",
    "reviewing": "保险公司正在审核材料，可能要求补充资料",
    "approved": "已通过",
    "rejected": "已拒赔",
    "paid": "已支付",
}


class ClaimResponse(BaseSchema):
    """一条理赔记录，列表和详情都可以复用"""

    id: UUID
    user_id: int
    policy_id: UUID | None
    claim_number: str | None
    claim_type: str
    amount: Decimal | None
    description: str | None
    status: ClaimStatus
    policy: ClaimPolicyResponse | None
    submitted_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def status_message(self) -> str:
        return STATUS_MESSAGES[self.status]


class ClaimListResponse(BaseSchema):
    """理赔列表响应"""

    items: list[ClaimResponse]
# class ClaimGuideStep(BaseSchema):
#     """理赔流程中的一个步骤"""
#
#     title: str
#     description: str
#
#
# class ClaimGuideMaterial(BaseSchema):
#     """理赔需要的一份材料"""
#
#     name: str
#     required: bool
#     remark: str
#
#
# class ClaimGuideResponse(BaseSchema):
#     """一份保单对应的理赔指引"""
#
#     policy_id: UUID
#     product_id: int
#     product_name: str
#     download_uri: str = "/api/v1/claim-guides/application-form"
#     steps: list[ClaimGuideStep]
#     materials: list[ClaimGuideMaterial]
#     notes: list[str]
