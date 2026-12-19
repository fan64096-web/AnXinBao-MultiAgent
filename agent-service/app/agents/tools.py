from uuid import uuid4

from fastapi.encoders import jsonable_encoder
from langchain.tools import tool
from decimal import Decimal
import json
from app.infra.database import AsyncSessionFactory
from app.modules.product.models import Product
from app.modules.product.service import ProductService
from langchain.tools import ToolRuntime
from langgraph.types import interrupt
from app.modules.insurance_plans.schemas import SaveCurrentInsurancePlanRequest
from app.modules.insurance_plans.service import InsurancePlansService
from uuid import UUID
from app.modules.policies.service import PoliciesService
from app.modules.claims.service import ClaimsService



@tool
async def query_user_policies(runtime: ToolRuntime):
    """查询当前用户的保险保单及对应的保险产品。"""

    user_id = runtime.config["configurable"]["user_id"]

    async with AsyncSessionFactory() as session:
        service = PoliciesService(session)
        result = await service.get_policy_list_service(
            user_id, "all"
        )

        policies = [
            item.model_dump(
                mode="json",
                include={
                    "id", "product_id", "policy_number",
                    "status", "product", "effective_at",
                    "expires_at", "coverage_amount"
                }
            )
            for item in result.items
        ]

        writer = get_stream_writer()
        writer({
            "type": "additional_info",
            "data": {"policies": policies}
        })

        return policies
@tool
async def query_claim_records(
    runtime: ToolRuntime,
    policy_id: UUID | None = None,
):
    """查询当前用户的理赔记录及理赔进度。

    Args:
        policy_id: 保单ID，不传则查询全部理赔记录。
    """

    user_id = runtime.config["configurable"]["user_id"]

    async with AsyncSessionFactory() as session:
        service = ClaimsService(session)
        result = await service.get_claim_list_service(
            user_id, policy_id
        )

        return result.model_dump(mode="json")
@tool
async def query_claim_detail(
    claim_id: UUID,
    runtime: ToolRuntime,
):
    """根据理赔记录ID查询具体案件的详细信息。

    Args:
        claim_id: 从理赔记录查询结果中获取的案件ID。
    """

    user_id = runtime.config["configurable"]["user_id"]

    async with AsyncSessionFactory() as session:
        service = ClaimsService(session)
        result = await service.get_claim_detail_service(
            user_id, claim_id
        )

        return jsonable_encoder(result)
@tool
async def query_claim_guide(
    policy_id: UUID,
    runtime: ToolRuntime,
):
    """查询指定保单的理赔流程、所需材料及申请表下载地址。

    Args:
        policy_id: 从用户保单查询结果中获取的真实保单ID。
    """

    user_id = runtime.config["configurable"]["user_id"]

    async with AsyncSessionFactory() as session:
        service = ClaimsService(session)

        return await service.get_claim_guide_by_id_service(
            user_id, policy_id
        )

@tool
async def save_insurance_plan(
    plan: SaveCurrentInsurancePlanRequest,
    runtime: ToolRuntime,
) -> dict:
    """请用户确认后，保存当前保险推荐方案。"""

    # 1. 暂停执行，等待用户确认
    decision = interrupt({
        "plan": plan.model_dump(mode="json"),
        "confirm_info": "是否确认保存这份保险推荐方案？",
        "action": ["approve", "reject"],
    })

    # 2. 用户拒绝
    if decision.get("action") != "approve":
        return {
            "message": f"用户取消保存，原因：{decision.get('reject_reason')}"
        }

    # 3. 用户确认，保存方案
    async with AsyncSessionFactory() as session:
        service = InsurancePlansService(session)

        result = await service.add_insurance_plan_service(
            user_id=runtime.config["configurable"]["user_id"],
            plan_name=plan.plan_name,
            items=plan.items,
            summary=plan.summary,
            insured_profile=plan.insured_profile,
        )

    return {
        "plan_id": str(result.id),
        "message": "保险方案保存成功",
    }


@tool
async def query_candidate_products(
    categories: list[str],
    premium_min: Decimal | None = None,
    limit_per_category: int = 5
):
    """
        根据险种和保费条件查询可用于推荐的候选保险产品。当用户咨询具体保险产品或需要保险产品推荐时使用。

        Args:
            categories: 产品分类列表，可选值为 medical、critical_illness、life、accident。
            premium_min: 最低保费上限，可选参数，只返回最低保费小于该值的产品。
            limit_per_category: 每个险种最多返回的产品数量，可选参数，默认5。
        """
    async with AsyncSessionFactory() as session:
        service = ProductService(session)
        products: list[Product] = await service.list_categories(
            categories,
            limit_per_category,
            premium_min
        )
        return jsonable_encoder(products)


from langgraph.config import get_stream_writer

@tool
async def query_product_clause(
    query: str,
    k: int,
    product_id: int,
) -> str:
    """查询指定保险产品的条款内容。

    Args:
        query: 需要从保险条款中查询的问题。
        product_id: 保险产品ID。
    """
    from app.rag import retriever

    chunks = await retriever.retrieve(
        query=query,
        product_id=product_id,
        k=k,
    )
    if not chunks:
        return "没有查询到相关保险条款。"
    prefix = uuid4().hex[:8]
    # 把model转换字典数据
    sources = {
        # 给文档编号，最终格式 {"ref-001": {"content": ""}}
        f"ref-{prefix}-{i:03d}": {
            "product_id": chunk.product_id,
            "clause_name": chunk.clause_name,
            "section_path": chunk.section_path,
            "content": chunk.content,
        }
        for i, chunk in enumerate(chunks, start=1)
    }

    # 把sources写到自定义事件中
    writer = get_stream_writer()
    writer({"type": "additional_info", "data": sources})

    # 以JSON格式返回
    return json.dumps(sources, ensure_ascii=False)
