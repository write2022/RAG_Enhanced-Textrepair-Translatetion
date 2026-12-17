import { getFlaskHistory } from "../api.js";
import {
  getServices,
  subscribeServices,
  SERVICE_STATUS_META,
} from "../health.js";
import { h, formatDateTime } from "../utils.js";
import {
  icon,
  pageHeader,
  badge,
  showToast,
} from "../ui.js";

const SERVICE_ORDER = ["java", "flask", "rabbitmq", "redis", "postgres"];

export function createSystemStatusPage() {
  const tableHost = h("div", { class: "table-host" });
  const refreshButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--secondary",
      onClick: () => probeFlask(),
    },
    icon("refresh", 16),
    h("span", { text: "检测 Flask" })
  );

  const root = h(
    "section",
    { class: "page status-page" },
    pageHeader(
      "系统状态",
      "仅显示前端实际能探测到的服务状态。",
      [refreshButton]
    ),
    h(
      "p",
      { class: "page-note" },
      "Java Gateway 没有独立健康检查接口，状态来自本页面发起的 Java 请求结果；Flask 通过 GET /history 进行真实探测；RabbitMQ、Redis、PostgreSQL 需要后端提供监控接口，当前标记为“未接入”，前端不推测其在线状态。"
    ),
    h("div", { class: "panel status-panel" }, tableHost),
    h(
      "p",
      { class: "page-note" },
      "服务状态来源于真实请求响应或请求异常；如果 Java 网关尚未进行过请求，会显示“未检测”。页面刷新不会改变后端状态。"
    )
  );

  let probeInFlight = false;

  function render() {
    const services = getServices();
    const tbody = h("tbody");

    for (const key of SERVICE_ORDER) {
      const service = services[key];

      if (!service) {
        continue;
      }

      const meta = SERVICE_STATUS_META[service.status] || SERVICE_STATUS_META.unknown;
      const action =
        key === "flask"
          ? h(
              "button",
              {
                type: "button",
                class: "btn btn--ghost btn--sm",
                disabled: probeInFlight,
                onClick: () => probeFlask(),
              },
              h("span", { text: probeInFlight ? "检测中…" : "重新检测" })
            )
          : h("span", {
              class: "muted-inline",
              text:
                key === "java"
                  ? "由 Java 请求结果更新"
                  : "需后端监控接口",
            });

      tbody.appendChild(
        h(
          "tr",
          {},
          h("td", {}, h("strong", { text: service.label })),
          h("td", {}, badge(meta.label, meta.tone)),
          h(
            "td",
            { class: "cell-result" },
            h("span", { text: service.detail || meta.label })
          ),
          h("td", {
            class: "cell-time",
            text: service.updatedAt ? formatDateTime(service.updatedAt) : "—",
          }),
          h("td", {}, action)
        )
      );
    }

    tableHost.replaceChildren(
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
              ["服务", "状态", "说明", "最近检测时间", "操作"].map((title) =>
                h("th", { text: title })
              )
            )
          ),
          tbody
        )
      )
    );
  }

  async function probeFlask() {
    if (probeInFlight) {
      return;
    }

    probeInFlight = true;
    refreshButton.disabled = true;
    render();

    try {
      await getFlaskHistory();
      render();
    } catch (error) {
      console.error("检测 Flask 失败:", error);
      showToast(error.message || "Flask 检测失败", "error");
      render();
    } finally {
      probeInFlight = false;
      refreshButton.disabled = false;
      render();
    }
  }

  const unsubscribe = subscribeServices(() => render());

  render();

  return {
    element: root,
    onShow: () => {
      render();
      probeFlask();
    },
    onHide: () => {},
    destroy: () => unsubscribe(),
  };
}
