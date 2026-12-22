from functools import lru_cache
from typing import TypedDict, Literal

from pydantic import BaseModel, Field
from langchain_deepseek import ChatDeepSeek
from langchain_core.messages import SystemMessage, HumanMessage
from langgraph.graph import StateGraph, START, END

from config import DEEPSEEK_API_KEY, DEEPSEEK_CHAT_URL


# 1. Pydantic：约束模型输出
# class TextRepairDecision(BaseModel):
#     needs_repair: bool = Field(
#         description="文本是否确实需要修补"
#     )
#     issue_types: list[str] = Field(
#         description="发现的问题类型，例如 OCR 错字、乱码、断行、缺损；没有问题则为空列表"
#     )
#     reason: str = Field(
#         description="判断理由"
#     )
#     repaired_text: str = Field(
#         description="修补后的完整文本；如果不需要修补，原样返回输入文本"
#     )
#     confidence: float = Field(
#         ge=0,
#         le=1,
#         description="对修补结果可靠性的置信度，范围 0 到 1"
#     )
class TextRepairDecision(BaseModel):
    needs_repair: bool = Field(
        description="文本是否确实需要修补。发现问题不代表一定能够修补。"
    )

    issue_types: list[Literal[
        "OCR错字",
        "异常断行",
        "乱码",
        "内容缺损",
        "语序异常"
    ]] = Field(
        description=(
            "发现的问题类型，可以同时包含多个类型。"
            "OCR错字指字符识别错误；异常断行指不合理的换行或单词拆分；"
            "乱码指无法正常识别的字符；内容缺损指原文存在缺失；"
            "语序异常指文本顺序明显错乱。没有问题则返回空列表。"
        )
    )

    reason: str = Field(
        description="判断理由，说明具体问题及判断依据。"
    )

    repaired_text: str = Field(
        description=(
            "修补后的文本。只允许修复有充分依据的问题；"
            "无法可靠恢复的缺损内容必须保留，不得凭空补写。"
            "如果不需要修补，则原样返回输入文本。"
        )
    )

    confidence: float = Field(
        ge=0,
        le=1,
        description="对修补结果可靠性的置信度，范围 0 到 1。"
    )

# 2. LangGraph 状态
class TranslationState(TypedDict, total=False):
    original_text: str
    needs_repair: bool
    issue_types: list[str]
    reason: str
    repaired_text: str
    confidence: float
    final_text: str
    repair_applied: bool


# 3. 初始化模型和工作流
def validate_repair(state: TranslationState):
    original = state["original_text"]
    repaired = (state.get("repaired_text") or "").strip()
    confidence = state.get("confidence", 0)

    # 基础校验失败，保留原文
    if not repaired or confidence < 0.75:
        return {
            "final_text": original,
            "repair_applied": False,
        }

    # 没有实际变化，也不视为修补
    if repaired == original.strip():
        return {
            "final_text": original,
            "repair_applied": False,
        }

    return {
        "final_text": repaired,
        "repair_applied": True,
    }

@lru_cache(maxsize=1)
def build_graph():
    # 从现有配置中复用 DeepSeek API 地址
    base_url = DEEPSEEK_CHAT_URL.removesuffix("/chat/completions")

    llm = ChatDeepSeek(
        model="deepseek-chat",
        api_key=DEEPSEEK_API_KEY,
        base_url=base_url,
        temperature=0,
        max_tokens=1500,
    )

    structured_llm = llm.with_structured_output(TextRepairDecision)

    # 节点一：分析文本，并生成修补候选
    def analyze_text(state: TranslationState):
        original = state["original_text"]

        decision = structured_llm.invoke([
            SystemMessage(content="""
你是一个专业的翻译前文本质量分析与修补助手。

你的任务不是润色，也不是改写，而是判断输入文本是否存在影响翻译质量的文本问题。

重点检查：
1. OCR 识别造成的错字、乱码、字符混淆。
2. 不合理的断行、单词拆分或句子粘连。
3. 明显的文本缺损或重复。
4. 因识别错误导致的语义不连贯。

严格遵守：
- 正常文本必须原样保留，不要为了改善表达而改写。
- 不得擅自补充原文中没有依据的事实、句子或内容。
- 如果缺损部分无法从上下文可靠恢复，保留原文，不要猜测。
- 技术术语、变量名、代码、数字和专有名词必须谨慎处理。
- 只有确认存在影响理解的问题时，needs_repair 才能为 true。
- 不需要修补时，repaired_text 必须与输入文本完全一致。
- 只返回符合结构要求的结果。
"""),
            HumanMessage(content=f"请分析以下文本：\n\n{original}")
        ])

        return {
            "needs_repair": decision.needs_repair,
            "issue_types": decision.issue_types,
            "reason": decision.reason,
            "repaired_text": decision.repaired_text,
            "confidence": decision.confidence,
            "final_text": original,
            "repair_applied": False,
        }

    # 节点二：校验修补候选
    def validate_repair(state: TranslationState):
        original = state["original_text"]
        repaired = (state.get("repaired_text") or "").strip()
        confidence = state.get("confidence", 0)

        # 基础校验失败，保留原文
        if not repaired or confidence < 0.75:
            return {
                "final_text": original,
                "repair_applied": False,
            }

        # 没有实际变化，也不视为修补
        if repaired == original.strip():
            return {
                "final_text": original,
                "repair_applied": False,
            }

        return {
            "final_text": repaired,
            "repair_applied": True,
        }

    # 条件路由：不需要修补就直接结束
    def route_after_analysis(state: TranslationState):
        if state.get("needs_repair"):
            return "validate"
        return END

    graph = StateGraph(TranslationState)

    graph.add_node("analyze", analyze_text)
    graph.add_node("validate", validate_repair)

    graph.add_edge(START, "analyze")

    graph.add_conditional_edges(
        "analyze",
        route_after_analysis,
        {
            "validate": "validate",
            END: END,
        }
    )

    graph.add_edge("validate", END)

    return graph.compile()


# 4. 对外提供统一调用入口
def process_text(text: str) -> dict:
    if not text or not text.strip():
        raise ValueError("输入文本不能为空")

    graph = build_graph()

    result = graph.invoke({
        "original_text": text,
    })

    return {
        "text": result["final_text"],
        "needs_repair": result["needs_repair"],
        "repair_applied": result["repair_applied"],
        "issue_types": result["issue_types"],
        "reason": result["reason"],
        "confidence": result["confidence"],
    }