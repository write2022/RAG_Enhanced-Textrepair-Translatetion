import { getFlaskHistory } from "../api.js";
import { getTasks, subscribeTasks } from "../store.js";
import { getSourceLanguageLabel, getTargetLanguageLabel } from "../config.js";
import {
  h,
  getText,
  getCreatedAt,
  formatDateTime,
  getHistoryTaskType,
  getHistorySourceDisplay,
  truncate,
  prettyValue,
  statusInfo,
} from "../utils.js";
import {
  icon,
  pageHeader,
  statusBadge,
  badge,
  loadingBlock,
  openDetailsModal,
  showToast,
} from "../ui.js";

const BACKEND_LABELS = {
  java: "Java Gateway",
  flask: "Flask / OCR",
};

function taskTypeLabel(type) {
  return type === "image" ? "图片 OCR" : "文本";
}

function sourceLanguageText(value) {
  if (!value || value === "auto") {
    return "自动检测（待接入）";
  }

  return getSourceLanguageLabel(value);
}

function historyCreatedTimestamp(record) {
  const value = getCreatedAt(record);
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function createTaskCenterPage() {
  const sessionHost = h("div", { class: "table-host" });
  const flaskHost = h("div", { class: "table-host" });
  const refreshButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--secondary",
      onClick: () => refreshAll(),
    },
    icon("refresh", 16),
    h("span", { text: "刷新" })
  );

  const root = h(
    "section",
    { class: "page task-center-page" },
    pageHeader(
      "任务中心",
      "查看异步任务状态、结果与错误信息。",
      [refreshButton]
    ),
    h(
      "p",
      { class: "page-note" },
      "Java Gateway 当前没有任务列表接口，本页“当前会话任务”仅展示本页面提交的 Java/Flask 任务；下方“Flask 历史任务”来自 GET /history（最近 50 条），不代表 Java 任务全量列表。"
    ),
    h(
      "section",
      { class: "panel task-section" },
      h(
        "div",
        { class: "panel-header" },
        h("h2", { text: "当前会话任务" }),
        h("span", { class: "panel-meta", text: "本页面提交的任务" })
      ),
      sessionHost
    ),
    h(
      "section",
      { class: "panel task-section" },
      h(
        "div",
        { class: "panel-header" },
        h("h2", { text: "Flask 历史任务" }),
        h("span", { class: "panel-meta", text: "GET /history · 最近 50 条" })
      ),
      flaskHost
    )
  );

  let flaskRows = [];
  let flaskLoading = false;
  let flaskError = "";

  function sessionStatusBadge(task) {
    return statusBadge(task.status, {
      type: task.type,
      longRunning: task.longRunning,
    });
  }

  function taskOutcomeText(task) {
    if (task.status === "done") {
      return task.result ? truncate(task.result, 72) : "（后端未返回译文）";
    }

    if (task.status === "failed" || task.status === "timeout") {
      return truncate(task.error || "任务处理失败", 72);
    }

    return task.longRunning ? "处理时间较长，继续等待结果…" : "任务处理中…";
  }

  function openSessionTaskDetails(task) {
    const meta = task.meta || {};
    const resultText =
      task.status === "done"
        ? task.result || "（后端未返回译文）"
        : task.status === "failed" || task.status === "timeout"
          ? task.error || "任务处理失败"
          : "任务处理中…";

    openDetailsModal({
      title: "任务详情",
      fields: [
        {
          label: "任务 ID",
          value: task.taskId || "—（无后端任务 ID）",
        },
        { label: "来源", value: BACKEND_LABELS[task.backend] || task.backend },
        { label: "类型", value: taskTypeLabel(task.type) },
        { label: "状态", value: sessionStatusBadge(task) },
        { label: "创建时间", value: formatDateTime(task.createdAt) },
        { label: "更新时间", value: formatDateTime(task.updatedAt) },
        { label: "源语言", value: sourceLanguageText(task.sourceLang) },
        {
          label: "目标语言",
          value: task.targetLang ? getTargetLanguageLabel(task.targetLang) : "—",
        },
        { label: "图片文件名", value: task.fileName || "—" },
        {
          label: "翻译质量评分",
          value:
            meta.score !== null && meta.score !== undefined
              ? String(meta.score)
              : "接口未返回",
        },
        {
          label: "缓存状态",
          value:
            meta.fromCache === true
              ? "命中（from_cache = true）"
              : meta.fromCache === false
                ? "未命中（from_cache = false）"
                : "接口未返回",
        },
      ],
      sections: [
        {
          title: task.type === "image" ? "图片任务" : "原文",
          text:
            task.type === "image"
              ? task.fileName || "（未记录文件名）"
              : task.sourceText || "—",
        },
        { title: "结果 / 错误信息", text: resultText },
        {
          title: "RAG 引用 / 术语",
          text: meta.ragReference ? prettyValue(meta.ragReference) : "接口未返回",
        },
        {
          title: "参考翻译 / 候选内容",
          text:
            meta.candidates !== null && meta.candidates !== undefined
              ? prettyValue(meta.candidates)
              : "接口未返回",
        },
        {
          title: "OCR 原文识别结果",
          text:
            Array.isArray(meta.lines) && meta.lines.length
              ? meta.lines.join("\n")
              : "接口未返回",
        },
      ],
    });
  }

  function renderSessionTable() {
    const tasks = getTasks();
    sessionHost.replaceChildren();

    if (!tasks.length) {
      sessionHost.appendChild(
        h("div", {
          class: "table-empty",
          text: "当前会话暂无已提交任务。前往翻译工作台提交文本或图片任务。",
        })
      );
      return;
    }

    const tbody = h("tbody");

    for (const task of tasks) {
      const info = statusInfo(task.status, {
        type: task.type,
        longRunning: task.longRunning,
      });

      tbody.appendChild(
        h(
          "tr",
          {},
          h(
            "td",
            {},
            h("span", {
              class: "code-chip",
              title: task.taskId || "无后端任务 ID",
              text: task.taskId ? truncate(task.taskId, 20) : "—",
            })
          ),
          h("td", { text: BACKEND_LABELS[task.backend] || task.backend }),
          h("td", { text: taskTypeLabel(task.type) }),
          h("td", {}, badge(info.label, info.tone)),
          h("td", { class: "cell-time", text: formatDateTime(task.createdAt) }),
          h(
            "td",
            { class: "cell-result" },
            h("span", {
              title: task.status === "done" ? task.result : task.error,
              text: taskOutcomeText(task),
            })
          ),
          h(
            "td",
            {},
            h(
              "button",
              {
                type: "button",
                class: "btn btn--ghost btn--sm",
                onClick: () => openSessionTaskDetails(task),
              },
              h("span", { text: "查看详情" })
            )
          )
        )
      );
    }

    sessionHost.appendChild(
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
              ["任务 ID", "来源", "类型", "状态", "创建时间", "执行结果 / 错误", "操作"].map(
                (title) => h("th", { text: title })
              )
            )
          ),
          tbody
        )
      )
    );
  }

  function openHistoryTaskDetails(record) {
    const type = getHistoryTaskType(record);
    const status = getText(record.status).toLowerCase();
    const result =
      status === "failed"
        ? getText(record.result) || "翻译失败"
        : getText(record.result) || "—";

    openDetailsModal({
      title: "Flask 历史任务详情",
      fields: [
        { label: "任务 ID", value: getText(record.task_id) || "—" },
        { label: "来源", value: "Flask /history" },
        { label: "类型", value: taskTypeLabel(type) },
        { label: "状态", value: statusBadge(status, { type }) },
        { label: "创建时间", value: formatDateTime(getCreatedAt(record)) },
        {
          label: "目标语言",
          value:
            getText(record.target_lang) || getText(record.targetLang) || "接口未返回",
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

  function renderFlaskTable() {
    flaskHost.replaceChildren();

    if (flaskLoading) {
      flaskHost.appendChild(loadingBlock("正在加载 Flask 历史任务…"));
      return;
    }

    if (flaskError) {
      flaskHost.appendChild(
        h(
          "div",
          { class: "inline-error" },
          h("div", { class: "alert alert--danger" }, [
            h("span", { class: "alert__icon" }, icon("alert", 18)),
            h(
              "div",
              { class: "alert__content" },
              h("strong", { text: "Flask 历史任务加载失败" }),
              h("p", { text: flaskError })
            ),
          ]),
          h(
            "button",
            {
              type: "button",
              class: "btn btn--secondary",
              onClick: () => loadFlaskHistory(),
            },
            "重试"
          )
        )
      );
      return;
    }

    if (!flaskRows.length) {
      flaskHost.appendChild(
        h("div", {
          class: "table-empty",
          text: "Flask 历史接口暂无任务记录。",
        })
      );
      return;
    }

    const tbody = h("tbody");

    for (const record of flaskRows) {
      const type = getHistoryTaskType(record);
      const status = getText(record.status).toLowerCase();
      const output =
        status === "pending"
          ? "任务处理中…"
          : status === "failed"
            ? getText(record.result) || "翻译失败"
            : getText(record.result) || "—";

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
              text: truncate(record.task_id || "—", 20),
            })
          ),
          h("td", { text: taskTypeLabel(type) }),
          h("td", {}, statusBadge(status, { type })),
          h("td", { class: "cell-time", text: formatDateTime(getCreatedAt(record)) }),
          h(
            "td",
            { class: "cell-result" },
            h("span", { title: output, text: truncate(output, 76) })
          ),
          h(
            "td",
            {},
            h(
              "button",
              {
                type: "button",
                class: "btn btn--ghost btn--sm",
                onClick: () => openHistoryTaskDetails(record),
              },
              h("span", { text: "查看详情" })
            )
          )
        )
      );
    }

    flaskHost.appendChild(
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
              ["任务 ID", "类型", "状态", "创建时间", "执行结果 / 错误", "操作"].map(
                (title) => h("th", { text: title })
              )
            )
          ),
          tbody
        )
      )
    );
  }

  async function loadFlaskHistory() {
    if (flaskLoading) {
      return;
    }

    flaskLoading = true;
    flaskError = "";
    renderFlaskTable();

    try {
      const records = await getFlaskHistory();
      flaskRows = records.slice().sort((a, b) => {
        return historyCreatedTimestamp(b) - historyCreatedTimestamp(a);
      });
    } catch (error) {
      console.error("加载 Flask 任务历史失败:", error);
      flaskError = error.message || "请稍后重试";
      flaskRows = [];
      showToast(flaskError, "error");
    } finally {
      flaskLoading = false;
      renderFlaskTable();
    }
  }

  function refreshAll() {
    renderSessionTable();
    loadFlaskHistory();
  }

  const unsubscribe = subscribeTasks(() => renderSessionTable());

  renderSessionTable();
  renderFlaskTable();

  return {
    element: root,
    onShow: () => {
      refreshAll();
    },
    onHide: () => {},
    destroy: () => unsubscribe(),
  };
}
