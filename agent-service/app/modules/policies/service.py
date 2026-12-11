from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.policies.exceptions import POLICY_NOT_FOUND_Exception
from app.modules.policies.models import Policy
from app.modules.policies.repository import PoliciesRepository
from app.modules.policies.schemas import PolicyListResponse



class PoliciesService:
    def __init__(self, session:AsyncSession):
        self.session = session
        self.repository = PoliciesRepository(session)
    async def get_policy_list_service(self, user_id: int, status: str ):
        rows = await self.repository.query_policy_list(user_id, status)

        items = []
        for policy, product in rows:
            # 先取出这张保单自身的字段，如 id、policy_number、status
            policy_data = {
                column.key: getattr(policy, column.key)
                for column in Policy.__table__.columns
            }

            # 再补上联查得到的产品对象
            policy_data["product"] = {
                "id": product.id,
                "name": product.name,
                "category": product.category,
            }
            items.append(policy_data)

        return PolicyListResponse(items=items)

    async def get_policy_by_id_service(self, user_id: int, policy_id: UUID):
        row = await self.repository.query_policy_by_id(user_id, policy_id)
        if not row:
            raise POLICY_NOT_FOUND_Exception()
        policy, product = row
        policy_data = {
            column.key: getattr(policy, column.key)
            for column in Policy.__table__.columns
        }

        # 再补上联查得到的产品对象
        policy_data["product"] = {
            "id": product.id,
            "name": product.name,
            "category": product.category,
        }
        return policy_data
