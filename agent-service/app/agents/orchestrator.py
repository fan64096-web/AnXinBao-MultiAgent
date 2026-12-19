
from langchain_core.messages import AIMessage, BaseMessage
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from .claim_agent import init_claim_agent
from langgraph.graph import StateGraph,START, END
from langgraph.types import Command
import json
from langchain_core.messages import HumanMessage, ToolMessage
from app.agents.schemas import InsuranceAgentState
from .chitchat import init_chitchat_agent
from .insurance_advisor import init_insurance_advisor
from .intent_router import router


async def route_node(
        state: InsuranceAgentState,
) :
    previous_workflow =  state.get("active_workflow", "")
    messages = state["messages"]
    ai_message = find_previous_ai_message(messages)
    context = f"上一轮的工作流:{previous_workflow}\n上一轮的AI回复:{ai_message}"
    result =  await router.route(messages[-1].text,context)
    if isinstance(result, str):
        return Command(
            update = {
                "previous_workflow": previous_workflow,
                "active_workflow": "chitchat",
                "messages": [AIMessage(content=result)],
            },
            goto = END
        )
    intent = result.intent
    return Command(
        update = {
            "previous_workflow": previous_workflow,
            "active_workflow": intent,
        },
        goto = intent
    )
def find_previous_ai_message(messages: list[BaseMessage]) -> str:
    """查找本轮用户消息之前最近一条可展示的AI回复"""

    for message in reversed(messages[:-1]):
        # 跳过非AIMessage
        if not isinstance(message, AIMessage):
            continue
        # 跳过工具消息
        if message.tool_calls:
            continue
        # 如果是正常AIMessage，直接返回
        if message.text:
            return message.text
    # 如果是空消息
    return ""
async def save_clause_sources(state: InsuranceAgentState):
    """保存本轮AI回复的条款引用信息"""

    messages = state["messages"]
    ai_message = messages[-1]
    sources = {}

    for message in reversed(messages):
        # 只处理本轮对话
        if isinstance(message, HumanMessage):
            break

        if isinstance(message, ToolMessage) and message.name == "query_product_clause":
            try:
                sources.update(json.loads(message.content))
            except json.JSONDecodeError:
                continue

    if not sources:
        return {}

    return {
        "additional_info": {
            ai_message.id: sources
        }
    }
async def claim_node(
        state: InsuranceAgentState,
):
    return {"messages": [AIMessage("理赔工作流暂未接入。")]}
async def human_handoff_node(
    state: InsuranceAgentState,
):
    return {
        "messages": [
            AIMessage("如需人工协助，请通过官方客服渠道联系我们。")
        ]
    }
async def fallback_node(
    state: InsuranceAgentState,
):
    return {
        "messages": [
            AIMessage("方便再具体说说您的需求吗？无论是了解保险产品、挑选保障方案，还是咨询理赔流程，我都可以帮您。")
        ]
    }

def init_insurance_orchestrator(
    checkpointer: AsyncPostgresSaver
):
    builder = StateGraph(InsuranceAgentState)
    builder.add_node("route", route_node)
    builder.add_node("save_clause_sources",save_clause_sources)
    builder.add_node("chitchat", init_chitchat_agent())
    builder.add_node("recommendation_plan", init_insurance_advisor())
    builder.add_node("claim", init_claim_agent())
    builder.add_node("human_handoff", human_handoff_node)
    builder.add_node("fallback", fallback_node)
    builder.add_edge(START, "route")
    builder.add_edge("chitchat", END)
    builder.add_edge("recommendation_plan","save_clause_sources")
    builder.add_edge("save_clause_sources",END)
    builder.add_edge("claim", "save_clause_sources")
    builder.add_edge("human_handoff", END)
    builder.add_edge("fallback", END)
    return builder.compile(checkpointer=checkpointer)
