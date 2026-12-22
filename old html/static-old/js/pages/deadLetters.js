import { getDeadTasks, requeueDeadTask } from "../api.js";
import {
  h,
  getText,
  formatDateTime,
  getCreatedAt,
  truncate,
  prettyValue,
} from "../utils.js";
import {
  icon,
  pageHeader,
  loadingBlock,
  emptyState,
  openDetailsModal,
  confirmDialog,
  showToast,
  alertBox,
} from "../ui.js";

export function createDeadLettersPage() {
  const tableHost = h("div", { class: "table-host" });
  const refreshButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--secondary",
      onClick: () => loadDeadLetters(),
    },
    icon("refresh", 16),
    h("span", { text: "刷新" })
  );

  const root = h(
    "section",
    { class: "page dead-page" },
    pageHeader(
      "死信管理",
      "查看并重新投递 RabbitMQ 死信任务。",
      [refreshButton]
    ),
    h(
      "p",
      { class: "page-note" },
      "数据来源：Flask GET /dead_tasks。重新投递会调用 POST /requeue/{task_id}，请求前会二次确认。"
    ),
    tableHost
  );

  let rows = [];
  let loading = false;
  let errorMessage = "";
  const requeueing = new Set();

  function openDetails(record) {
    const taskId = getText(record.task_id);

    openDetailsModal({
      title: "死信任务详情",
      fields: [
        { label: "任务 ID", value: taskId || "—" },
        { label: "状态", value: getText(record.status) || "dead" },
        { label: "失败原因", value: getText(record.fail_reason) || "—" },
        { label: "失败阶段", value: getText(record.fail_stage) || "—" },
        {
          label: "重试次数",
          value:
            record.retry_count === null || record.retry_count === undefined
              ? "—"
              : String(record.retry_count),
        },
        { label: "创建时间", value: formatDateTime(getCreatedAt(record)) },
        {
          label: "重投时间",
          value: record.requeued_at
            ? formatDateTime(record.requeued_at)
            : "—",
        },
      ],
      sections: [
        {
          title: "原始消息 original_msg",
          text:
            record.original_msg === null || record.original_msg === undefined
              ? "—"
              : prettyValue(record.original_msg),
        },
      ],
    });
  }

  async function handleRequeue(record, button) {
    const taskId = getText(record.task_id);

    if (!taskId || requeueing.has(taskId)) {
      return;
    }

    const confirmed = await confirmDialog({
      title: "确认重新投递",
      message: `确定将任务 ${taskId} 重新投递到消息队列吗？`,
      confirmLabel: "重新投递",
      cancelLabel: "取消",
      tone: "primary",
    });

    if (!confirmed) {
      return;
    }

    requeueing.add(taskId);
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "投递中…";

    try {
      await requeueDeadTask(taskId);
      showToast("任务已重新投递", "success");
      await loadDeadLetters();
    } catch (error) {
      console.error("重新投递死信任务失败:", error);
      showToast(error.message || "重新投递失败，请稍后重试", "error");
      requeueing.delete(taskId);
      button.disabled = false;
      button.textContent = originalText;
    } finally {
      requeueing.delete(taskId);
    }
  }

  function renderTable() {
    tableHost.replaceChildren();

    if (loading) {
      tableHost.appendChild(loadingBlock("正在加载死信任务…"));
      refreshButton.disabled = true;
      return;
    }

    refreshButton.disabled = false;

    if (errorMessage) {
      tableHost.appendChild(
        h(
          "div",
          { class: "inline-error" },
          alertBox("danger", "死信任务加载失败", errorMessage),
          h(
            "button",
            {
              type: "button",
              class: "btn btn--secondary",
              onClick: () => loadDeadLetters(),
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
          iconName: "dead",
          title: "暂无死信任务",
          description: "当前没有需要人工处理的死信记录。",
        })
      );
      return;
    }

    const tbody = h("tbody");

    for (const record of rows) {
      const taskId = getText(record.task_id);
      const failReason = getText(record.fail_reason) || "—";
      const failStage = getText(record.fail_stage) || "—";
      const retryCount =
        record.retry_count === null || record.retry_count === undefined
          ? "—"
          : String(record.retry_count);
      const isRequeueing = requeueing.has(taskId);

      const requeueButton = h(
        "button",
        {
          type: "button",
          class: "btn btn--primary btn--sm",
          disabled: isRequeueing || !taskId,
          onClick: () => handleRequeue(record, requeueButton),
        },
        h("span", { text: isRequeueing ? "投递中…" : "重新投递" })
      );

      tbody.appendChild(
        h(
          "tr",
          {},
          h(
            "td",
            {},
            h("span", {
              class: "code-chip",
              title: taskId,
              text: truncate(taskId || "—", 20),
            })
          ),
          h(
            "td",
            { class: "cell-source" },
            h("span", { title: failReason, text: truncate(failReason, 66) })
          ),
          h("td", { text: failStage }),
          h("td", { text: retryCount }),
          h("td", { class: "cell-time", text: formatDateTime(getCreatedAt(record)) }),
          h(
            "td",
            {},
            h(
              "div",
              { class: "table-actions" },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn--ghost btn--sm",
                  onClick: () => openDetails(record),
                },
                h("span", { text: "查看详情" })
              ),
              requeueButton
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
              ["任务 ID", "失败原因", "失败阶段", "重试次数", "创建时间", "操作"].map(
                (title) => h("th", { text: title })
              )
            )
          ),
          tbody
        )
      )
    );
  }

  async function loadDeadLetters() {
    if (loading) {
      return;
    }

    loading = true;
    errorMessage = "";
    renderTable();

    try {
      rows = await getDeadTasks();
    } catch (error) {
      console.error("加载死信任务失败:", error);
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
    onShow: () => loadDeadLetters(),
    onHide: () => {},
  };
}
