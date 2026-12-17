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
  statusBadge,
  loadingBlock,
  emptyState,
  openDetailsModal,
  alertBox,
  showToast,
} from "../ui.js";

function getCreatedTimestamp(record) {
  const value = getCreatedAt(record ? record : null);

  if (!value) {
    return 0;
  }

  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function createHistoryPage() {
  const tableHost = h("div", { class: "table-host" });
  const refreshButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--secondary",
      onClick: () => loadHistory(),
    },
    icon("refresh", 16),
    h("span", { text: "刷新" })
  );

  const root = h(
    "section",
    { class: "page history-page" },
    pageHeader(
      "翻译历史",
      "查看 Flask 历史接口返回的翻译任务与结果。",
      [refreshButton]
    ),
    h(
      "p",
      { class: "page-note" },
      "数据来源：Flask GET /history（当前后端返回最近 50 条）。Java 网关历史接口尚未接入，本页不会假设 Java 与 Flask 共享同一任务库。源/目标语言字段若接口未返回则显示“—”。"
    ),
    tableHost
  );

  let rows = [];
  let loading = false;
  let errorMessage = "";

  function displayLanguage(record, keys) {
    for (const key of keys) {
      const value = getText(record ? record[key] : "");

      if (value) {
        return value;
      }
    }

    return "—";
  }

  function openRecordDetails(record) {
    const status = getText(record.status).toLowerCase();
    const result =
      status === "failed"
        ? getText(record.result) || "翻译失败"
        : getText(record.result) || "—";

    openDetailsModal({
      title: "历史任务详情",
      fields: [
        { label: "任务 ID", value: getText(record.task_id) || "—" },
        {
          label: "任务类型",
          value: getHistoryTaskType(record) === "image" ? "图片 OCR" : "文本",
        },
        { label: "状态", value: statusBadge(status, { type: getHistoryTaskType(record) }) },
        { label: "创建时间", value: formatDateTime(getCreatedAt(record)) },
        {
          label: "源语言",
          value: displayLanguage(record, ["source_lang", "sourceLang"]),
        },
        {
          label: "目标语言",
          value: displayLanguage(record, ["target_lang", "targetLang"]),
        },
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
        { title: "译文 / 结果", text: result },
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

    if (loading) {
      tableHost.appendChild(loadingBlock("正在加载历史记录…"));
      refreshButton.disabled = true;
      return;
    }

    refreshButton.disabled = false;

    if (errorMessage) {
      tableHost.appendChild(
        h(
          "div",
          { class: "inline-error" },
          alertBox("danger", "历史记录加载失败", errorMessage),
          h(
            "button",
            {
              type: "button",
              class: "btn btn--secondary",
              onClick: () => loadHistory(),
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
          iconName: "history",
          title: "暂无翻译历史",
          description: "当前 Flask 历史接口没有返回记录。",
        })
      );
      return;
    }

    const tbody = h("tbody");

    for (const record of rows) {
      const status = getText(record.status).toLowerCase();
      const type = getHistoryTaskType(record);
      const source = getHistorySourceDisplay(record);
      const result = getText(record.result);
      const resultSummary =
        status === "pending"
          ? "处理中…"
          : status === "failed"
            ? result || "翻译失败"
            : result || "—";

      tbody.appendChild(
        h(
          "tr",
          {},
          h(
            "td",
            {},
            h("span", {
              class: "task-id code-chip",
              title: getText(record.task_id) || "",
              text: truncate(record.task_id || "—", 18),
            })
          ),
          h("td", {}, type === "image" ? "图片 OCR" : "文本"),
          h(
            "td",
            { class: "cell-source" },
            h("span", { title: source, text: truncate(source, 80) })
          ),
          h(
            "td",
            { class: "cell-result" },
            h("span", { title: result || "", text: truncate(resultSummary, 80) })
          ),
          h("td", { text: displayLanguage(record, ["source_lang", "sourceLang"]) }),
          h("td", { text: displayLanguage(record, ["target_lang", "targetLang"]) }),
          h("td", {}, statusBadge(status, { type })),
          h("td", { class: "cell-time", text: formatDateTime(getCreatedAt(record)) }),
          h(
            "td",
            {},
            h(
              "button",
              {
                type: "button",
                class: "btn btn--ghost btn--sm",
                onClick: () => openRecordDetails(record),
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
              [
                "任务 ID",
                "类型",
                "原文摘要",
                "译文摘要",
                "源语言",
                "目标语言",
                "状态",
                "创建时间",
                "操作",
              ].map((title) => h("th", { text: title }))
            )
          ),
          tbody
        )
      )
    );
  }

  async function loadHistory() {
    if (loading) {
      return;
    }

    loading = true;
    errorMessage = "";
    renderTable();

    try {
      const records = await getFlaskHistory();
      rows = records.slice().sort((a, b) => {
        return getCreatedTimestamp(b) - getCreatedTimestamp(a);
      });
    } catch (error) {
      console.error("加载历史失败:", error);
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
    onShow: () => loadHistory(),
    onHide: () => {},
  };
}
