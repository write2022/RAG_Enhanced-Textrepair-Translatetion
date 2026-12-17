import { getFlaskHistory } from "../api.js";
import {
  h,
  getText,
  getCreatedAt,
  formatDateTime,
  getHistoryTaskType,
  getHistorySourceDisplay,
  truncate,
  prettyValue,
} from "../utils.js";
import {
  icon,
  pageHeader,
  loadingBlock,
  emptyState,
  openDetailsModal,
  showToast,
  alertBox,
} from "../ui.js";

function createdTimestamp(record) {
  const value = getCreatedAt(record);
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function hasRagMetadata(record) {
  return Boolean(
    record &&
      (record.rag_reference ||
        (record.score !== null && record.score !== undefined) ||
        (record.candidates !== null && record.candidates !== undefined))
  );
}

function candidatesSummary(candidates) {
  if (candidates === null || candidates === undefined) {
    return "接口未返回";
  }

  if (Array.isArray(candidates)) {
    return `已返回 ${candidates.length} 项候选内容`;
  }

  if (typeof candidates === "object") {
    return `已返回对象（${Object.keys(candidates).length} 个字段）`;
  }

  return truncate(prettyValue(candidates), 60);
}

export function createRagPage() {
  const tableHost = h("div", { class: "table-host" });
  const summary = h("span", { class: "panel-meta" });
  const refreshButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--secondary",
      onClick: () => loadData(),
    },
    icon("refresh", 16),
    h("span", { text: "刷新" })
  );

  const root = h(
    "section",
    { class: "page rag-page" },
    pageHeader(
      "术语库 / RAG",
      "查看后端实际返回的 RAG 与翻译质量元数据。",
      [refreshButton]
    ),
    h(
      "p",
      { class: "page-note" },
      "术语库增删改管理接口尚未接入。本页当前为只读视图，数据来自 Flask GET /history 返回的 rag_reference、score、candidates 字段；不会生成或补全任何术语数据。"
    ),
    h(
      "section",
      { class: "panel" },
      h(
        "div",
        { class: "panel-header" },
        h("h2", { text: "历史任务中的 RAG 元数据" }),
        summary
      ),
      tableHost
    ),
    h(
      "p",
      { class: "page-note rag-integration-note" },
      "现有知识库向量导入依赖离线脚本 ingest.py，前端目前没有对应的导入或术语维护 API；待后端提供接口后再补充管理操作。"
    )
  );

  let rows = [];
  let loading = false;
  let errorMessage = "";

  function openDetails(record) {
    const type = getHistoryTaskType(record);

    openDetailsModal({
      title: "RAG / 翻译质量详情",
      fields: [
        { label: "任务 ID", value: getText(record.task_id) || "—" },
        { label: "类型", value: type === "image" ? "图片 OCR" : "文本" },
        { label: "创建时间", value: formatDateTime(getCreatedAt(record)) },
        { label: "状态", value: getText(record.status) || "—" },
        {
          label: "翻译质量评分",
          value:
            record.score !== null && record.score !== undefined
              ? String(record.score)
              : "接口未返回",
        },
      ],
      sections: [
        { title: "原文", text: getHistorySourceDisplay(record) },
        { title: "译文", text: getText(record.result) || "接口未返回" },
        {
          title: "RAG 引用 / 术语",
          text: record.rag_reference ? prettyValue(record.rag_reference) : "接口未返回",
        },
        {
          title: "参考翻译 / 候选内容",
          text:
            record.candidates !== null && record.candidates !== undefined
              ? prettyValue(record.candidates)
              : "接口未返回",
        },
      ],
    });
  }

  function renderTable() {
    tableHost.replaceChildren();
    summary.textContent = loading ? "加载中…" : `${rows.length} 条含 RAG / 质量元数据`;

    if (loading) {
      tableHost.appendChild(loadingBlock("正在加载 RAG 元数据…"));
      refreshButton.disabled = true;
      return;
    }

    refreshButton.disabled = false;

    if (errorMessage) {
      tableHost.appendChild(
        h(
          "div",
          { class: "inline-error" },
          alertBox("danger", "RAG 数据加载失败", errorMessage),
          h(
            "button",
            {
              type: "button",
              class: "btn btn--secondary",
              onClick: () => loadData(),
            },
            icon("refresh", 16),
            h("span", { text: "重试" })
          )
        )
      );
      return;
    }

    if (!rows.length) {
      tableHost.appendChild(
        emptyState({
          iconName: "glossary",
          title: "暂无 RAG 元数据",
          description:
            "Flask /history 当前没有返回带 rag_reference、score 或 candidates 的任务记录。",
        })
      );
      return;
    }

    const tbody = h("tbody");

    for (const record of rows) {
      const rag = getText(record.rag_reference);
      const score =
        record.score !== null && record.score !== undefined
          ? String(record.score)
          : "—";

      tbody.appendChild(
        h(
          "tr",
          {},
          h(
            "td",
            {},
            h("span", {
              class: "code-chip",
              title: getText(record.task_id) || "",
              text: truncate(record.task_id || "—", 18),
            })
          ),
          h("td", { class: "cell-time", text: formatDateTime(getCreatedAt(record)) }),
          h("td", { text: score }),
          h(
            "td",
            { class: "cell-source" },
            h("span", {
              title: rag,
              text: rag ? truncate(rag, 94) : "—",
            })
          ),
          h("td", { text: candidatesSummary(record.candidates) }),
          h(
            "td",
            {},
            h(
              "button",
              {
                type: "button",
                class: "btn btn--ghost btn--sm",
                onClick: () => openDetails(record),
              },
              h("span", { text: "查看详情" })
            )
          )
        )
      );
    }

    tableHost.appendChild(
      h(
        "div",
        { class: "table-wrap" },
        h(
          "table",
          { class: "data-table" },
          h(
            "thead",
            {},
            h(
              "tr",
              {},
              ["任务 ID", "创建时间", "翻译质量评分", "RAG 引用 / 术语", "参考翻译 / 候选", "操作"].map(
                (title) => h("th", { text: title })
              )
            )
          ),
          tbody
        )
      )
    );
  }

  async function loadData() {
    if (loading) {
      return;
    }

    loading = true;
    errorMessage = "";
    renderTable();

    try {
      const records = await getFlaskHistory();
      rows = records
        .filter(hasRagMetadata)
        .slice()
        .sort((a, b) => createdTimestamp(b) - createdTimestamp(a));
    } catch (error) {
      console.error("加载 RAG 元数据失败:", error);
      errorMessage = error.message || "请稍后重试";
      rows = [];
      showToast(errorMessage, "error");
    } finally {
      loading = false;
      renderTable();
    }
  }

  return {
    element: root,
    onShow: () => loadData(),
    onHide: () => {},
  };
}
