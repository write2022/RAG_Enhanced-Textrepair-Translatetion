import { CONFIG } from "./config.js";
import { setServiceStatus } from "./health.js";

const SERVICE_LABELS = {
  java: "Java Gateway",
  flask: "Flask API",
};

export class ApiError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "ApiError";
    this.source = options.source || null;
    this.status = options.status ?? null;
    this.code = options.code ?? null;
    this.payload = options.payload ?? null;
  }
}

function getServerMessage(payload) {
  if (!payload || typeof payload !== "object") {
    return "";
  }

  return String(payload.msg || payload.error || payload.message || "").trim();
}

function markDegraded(source, detail) {
  setServiceStatus(source, "degraded", detail);
}

async function fetchJson(url, options, source) {
  const serviceLabel = SERVICE_LABELS[source] || "后端服务";
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(
    () => controller.abort(),
    CONFIG.requestTimeoutMs
  );
  let response;

  try {
    response = await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    const timedOut = Boolean(error && error.name === "AbortError");
    setServiceStatus(source, "offline", timedOut ? "请求超时" : "网络请求失败");
    throw new ApiError(
      timedOut
        ? `${serviceLabel} 请求超时，请稍后重试`
        : `无法连接 ${serviceLabel}，请确认服务已启动且允许跨域访问`,
      { source, payload: null }
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }

  let rawText;

  try {
    rawText = await response.text();
  } catch (error) {
    markDegraded(source, "读取响应失败");
    throw new ApiError(`${serviceLabel} 响应读取失败`, {
      source,
      status: response.status,
    });
  }

  let payload = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch (error) {
      markDegraded(source, `HTTP ${response.status} · 响应不是有效 JSON`);
      throw new ApiError(
        `${serviceLabel} 返回了无法解析的数据（HTTP ${response.status}）`,
        { source, status: response.status }
      );
    }
  }

  if (!response.ok) {
    const detail = getServerMessage(payload) || `HTTP ${response.status}`;
    markDegraded(source, detail);
    throw new ApiError(
      getServerMessage(payload) ||
        `${serviceLabel} 请求失败（HTTP ${response.status}）`,
      {
        source,
        status: response.status,
        payload,
      }
    );
  }

  if (!payload || typeof payload !== "object") {
    markDegraded(source, "响应格式异常");
    throw new ApiError(`${serviceLabel} 返回的数据格式异常`, {
      source,
      status: response.status,
    });
  }

  setServiceStatus(source, "online", "响应正常");
  return payload;
}

function unwrapJavaResponse(payload) {
  if (Number(payload.code) !== 200) {
    const message = getServerMessage(payload) || "Java 接口请求失败";
    markDegraded("java", message);
    throw new ApiError(message, {
      source: "java",
      code: payload.code,
      payload,
    });
  }

  if (!payload.data || typeof payload.data !== "object") {
    markDegraded("java", "响应缺少 data");
    throw new ApiError("Java 接口响应缺少 data", {
      source: "java",
      payload,
    });
  }

  return payload.data;
}

export async function submitJavaTask(text, targetLang) {
  const payload = await fetchJson(
    `${CONFIG.javaBase}/api/task/submit`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, targetLang }),
    },
    "java"
  );

  return unwrapJavaResponse(payload);
}

export async function getJavaTask(taskId) {
  const payload = await fetchJson(
    `${CONFIG.javaBase}/api/task/${encodeURIComponent(taskId)}`,
    { cache: "no-store" },
    "java"
  );

  return unwrapJavaResponse(payload);
}

export async function uploadJavaImage(file, targetLang) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("targetLang", targetLang);

  const payload = await fetchJson(
    `${CONFIG.javaBase}/api/task/upload`,
    {
      method: "POST",
      body: formData,
    },
    "java"
  );

  return unwrapJavaResponse(payload);
}

export async function getFlaskHistory() {
  const payload = await fetchJson(
    `${CONFIG.flaskBase}/history`,
    { cache: "no-store" },
    "flask"
  );

  if (!Array.isArray(payload)) {
    markDegraded("flask", "历史接口返回格式异常");
    throw new ApiError("历史记录格式错误", {
      source: "flask",
      payload,
    });
  }

  return payload;
}

export async function getDeadTasks() {
  const payload = await fetchJson(
    `${CONFIG.flaskBase}/dead_tasks`,
    { cache: "no-store" },
    "flask"
  );

  if (!Array.isArray(payload)) {
    markDegraded("flask", "死信接口返回格式异常");
    throw new ApiError("死信任务格式错误", {
      source: "flask",
      payload,
    });
  }

  return payload;
}

export async function requeueDeadTask(taskId) {
  const payload = await fetchJson(
    `${CONFIG.flaskBase}/requeue/${encodeURIComponent(taskId)}`,
    { method: "POST" },
    "flask"
  );

  return payload;
}
