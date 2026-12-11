
from langchain_core.messages import AIMessage, BaseMessage
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from langgraph.graph import StateGraph,START, END
from langgraph.types import Command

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

async def claim_node(
        state: InsuranceAgentState,
):
    return {"messages": [AIMessage("理赔工作流暂未接入。")]}
async def human_handoff_node(
        state: InsuranceAgentState,
):
    return {"messages": [AIMessage("已记录转人工请求，后续可接入人工客服系统。")]}
async def fallback_node(
        state: InsuranceAgentState,
):
    return {"messages": [AIMessage("我还不能确定你的需求，请说明是想咨询保险、推荐方案还是办理理赔。")]}

def init_insurance_orchestrator(
    checkpointer: AsyncPostgresSaver
):
    builder = StateGraph(InsuranceAgentState)
    builder.add_node("route", route_node)
    builder.add_node("chitchat", init_chitchat_agent())
    builder.add_node("recommendation_plan", init_insurance_advisor())
    builder.add_node("claim", claim_node)
    builder.add_node("human_handoff", human_handoff_node)
    builder.add_node("fallback", fallback_node)
    builder.add_edge(START, "route")
    builder.add_edge("chitchat", END)
    builder.add_edge("recommendation_plan", END)
    builder.add_edge("claim", END)
    builder.add_edge("human_handoff", END)
    builder.add_edge("fallback", END)
    return builder.compile(checkpointer=checkpointer)
