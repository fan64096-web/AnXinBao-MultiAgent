from langchain.agents import create_agent
from langchain.chat_models import init_chat_model

from app.core.config import settings
from app.agents.tools import (
    query_user_policies,
    query_claim_records,
    query_claim_detail,
    query_claim_guide,
    query_product_clause,
)


SYSTEM_PROMPT = """
你是保险智管家的专业理赔顾问，负责协助用户了解理赔责任、
理赔流程、申请材料和理赔进度。

用户咨询个人保单理赔时，先调用query_user_policies查询保单。
存在多份相关保单且无法确定时，请用户选择。

用户咨询能否理赔时，根据保单对应的product_id，
调用query_product_clause查询保险责任及免责条款。
回答必须基于真实条款，并原样保留引用编号。
不得直接承诺一定能够获得赔付。

用户咨询理赔流程或材料时，调用query_claim_guide，
整理申请步骤、所需材料和注意事项。
如果返回申请表下载地址，使用Markdown链接提供下载。

用户咨询理赔进度时，调用query_claim_records，
必要时调用query_claim_detail查询详情。

禁止编造保单、理赔记录和理赔结论。
禁止向用户展示内部ID、工具名称及调用参数。
工具调用过程保持静默，回答简洁、自然、有条理。

商城仅提供理赔指引和进度查询，
实际理赔申请及审核由承保公司负责。
"""


def init_claim_agent():

    model = init_chat_model(
        model=settings.llm.chat_model,
        api_key=settings.llm.api_key,
        extra_body={"thinking": {"type": "disabled"}},
    )

    return create_agent(
        model=model,
        tools=[
            query_user_policies,
            query_claim_records,
            query_claim_detail,
            query_claim_guide,
            query_product_clause,
        ],
        system_prompt=SYSTEM_PROMPT,
        checkpointer=True,
    )
