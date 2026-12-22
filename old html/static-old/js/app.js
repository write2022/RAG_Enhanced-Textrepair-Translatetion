import { createWorkbenchPage } from "./pages/workbench.js";
import { createFileTranslationPage } from "./pages/fileTranslation.js";
import { createHistoryPage } from "./pages/history.js";
import { createTaskCenterPage } from "./pages/tasks.js";
import { createRagPage } from "./pages/rag.js";
import { createDeadLettersPage } from "./pages/deadLetters.js";
import { createSystemStatusPage } from "./pages/systemStatus.js";
import { createSettingsPage } from "./pages/settings.js";
import { getServices, subscribeServices, SERVICE_STATUS_META } from "./health.js";
import { stopAllPolling } from "./store.js";

const ROUTES = {
  workbench: {
    title: "翻译工作台",
    breadcrumb: "工作空间 / 翻译工作台",
    create: createWorkbenchPage,
  },
  files: {
    title: "文件翻译",
    breadcrumb: "工作空间 / 文件翻译",
    create: createFileTranslationPage,
  },
  history: {
    title: "翻译历史",
    breadcrumb: "工作空间 / 翻译历史",
    create: createHistoryPage,
  },
  tasks: {
    title: "任务中心",
    breadcrumb: "翻译管理 / 任务中心",
    create: createTaskCenterPage,
  },
  rag: {
    title: "术语库 / RAG",
    breadcrumb: "翻译管理 / 术语库 / RAG",
    create: createRagPage,
  },
  "dead-letters": {
    title: "死信管理",
    breadcrumb: "系统管理 / 死信管理",
    create: createDeadLettersPage,
  },
  status: {
    title: "系统状态",
    breadcrumb: "系统管理 / 系统状态",
    create: createSystemStatusPage,
  },
  settings: {
    title: "设置",
    breadcrumb: "设置",
    create: createSettingsPage,
  },
};

const pageContainer = document.getElementById("page-container");
const breadcrumb = document.getElementById("breadcrumb");
const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menu-toggle");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const navItems = Array.from(document.querySelectorAll(".nav-item[data-route]"));
const serviceChip = document.getElementById("service-chip");
const serviceChipText = document.getElementById("service-chip-text");

const pageInstances = new Map();
let currentName = null;

function setSidebarOpen(open) {
  sidebar.classList.toggle("is-open", open);
  sidebarBackdrop.hidden = !open;
  menuToggle.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("sidebar-open", open);
}

function routeFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return ROUTES[raw] ? raw : "workbench";
}

function updateNav(name) {
  for (const item of navItems) {
    const active = item.dataset.route === name;
    item.classList.toggle("is-active", active);

    if (active) {
      item.setAttribute("aria-current", "page");
    } else {
      item.removeAttribute("aria-current");
    }
  }
}

function renderServiceChip() {
  const services = getServices();
  const java = services.java;
  const flask = services.flask;
  const statuses = [java.status, flask.status];
  let text = "服务状态";
  let tone = "neutral";

  if (statuses.includes("offline")) {
    text = "服务异常";
    tone = "danger";
  } else if (statuses.includes("degraded")) {
    text = "部分异常";
    tone = "warning";
  } else if (java.status === "online" && flask.status === "online") {
    text = "服务在线";
    tone = "success";
  } else if (statuses.includes("online")) {
    text = "服务部分在线";
    tone = "info";
  }

  const javaMeta = SERVICE_STATUS_META[java.status] || SERVICE_STATUS_META.unknown;
  const flaskMeta = SERVICE_STATUS_META[flask.status] || SERVICE_STATUS_META.unknown;

  serviceChip.dataset.tone = tone;
  serviceChipText.textContent = text;
  serviceChip.title = `Java Gateway：${javaMeta.label}（${java.detail}）；Flask API：${flaskMeta.label}（${flask.detail}）`;
  serviceChip.setAttribute(
    "aria-label",
    `服务状态：${text}。${serviceChip.title}`
  );
}

function showPage(name) {
  const routeName = ROUTES[name] ? name : "workbench";
  const route = ROUTES[routeName];

  if (currentName && currentName !== routeName) {
    const previous = pageInstances.get(currentName);

    if (previous) {
      previous.element.hidden = true;
      previous.onHide?.();
    }
  }

  let instance = pageInstances.get(routeName);

  if (!instance) {
    instance = route.create();
    pageInstances.set(routeName, instance);
    pageContainer.appendChild(instance.element);
  }

  instance.element.hidden = false;
  currentName = routeName;
  updateNav(routeName);
  breadcrumb.textContent = route.breadcrumb;
  document.title = `${route.title} · LinguaDesk 企业级 AI 翻译平台`;
  setSidebarOpen(false);
  instance.onShow?.();
}

function handleHashChange() {
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0];

  if (!ROUTES[raw]) {
    window.history.replaceState(null, "", "#/workbench");
    showPage("workbench");
    return;
  }

  showPage(raw);
}

menuToggle.addEventListener("click", () => {
  setSidebarOpen(!sidebar.classList.contains("is-open"));
});

sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));

for (const item of navItems) {
  item.addEventListener("click", () => setSidebarOpen(false));
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
    setSidebarOpen(false);
  }
});

window.addEventListener("hashchange", handleHashChange);
window.addEventListener("beforeunload", stopAllPolling);

subscribeServices(renderServiceChip);
renderServiceChip();

const initialRaw = window.location.hash.replace(/^#\/?/, "").split("?")[0];

if (!initialRaw || !ROUTES[initialRaw]) {
  window.history.replaceState(null, "", "#/workbench");
}

showPage(routeFromHash());
