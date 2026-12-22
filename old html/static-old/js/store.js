import { CONFIG } from "./config.js";
import { getFlaskHistory, getJavaTask } from "./api.js";
import { showToast } from "./ui.js";

const tasks = new Map();
const listeners = new Set();

let scheduler = null;
let flaskFetchInFlight = false;
let flaskNetworkNotified = false;
let localSequence = 0;

const TERMINAL_STATUSES = new Set(["done", "failed", "timeout"]);

export function taskKey(backend, taskId) {
  return `${backend}:${String(taskId)}`;
}

function isTerminal(status) {
  return TERMINAL_STATUSES.has(status);
}

function notify(task) {
  for (const listener of listeners) {
    try {
      listener(task);
    } catch (error) {
      console.error("任务状态订阅回调失败:", error);
    }
  }
}

export function subscribeTasks(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function createdAtTimestamp(task) {
  const value = new Date(task.createdAt).getTime();
  return Number.isFinite(value) ? value : 0;
}

export function getTasks() {
  return Array.from(tasks.values()).sort(
    (a, b) => createdAtTimestamp(b) - createdAtTimestamp(a)
  );
}

export function getTask(key) {
  return tasks.get(key) || null;
}

function mergeMeta(base, patch) {
  const result = { ...(base || {}) };

  if (patch && typeof patch === "object") {
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) {
        result[key] = value;
      }
    }
  }

  return result;
}

function makeTask(input) {
  const now = new Date().toISOString();
  const backend = input.backend || "flask";
  const taskId =
    input.taskId === null || input.taskId === undefined
      ? null
      : String(input.taskId);
  const key =
    input.key ||
    (taskId
      ? taskKey(backend, taskId)
      : `local:${backend}:${++localSequence}`);

  return {
    key,
    backend,
    taskId,
    type: input.type || "text",
    status: input.status || "pending",
    sourceText: input.sourceText || "",
    targetLang: input.targetLang || "",
    sourceLang: input.sourceLang || "auto",
    fileName: input.fileName || "",
    createdAt: input.createdAt || now,
    updatedAt: input.updatedAt || now,
    result: input.result ?? "",
    error: input.error ?? "",
    pollCount: 0,
    longRunning: false,
    checking: false,
    networkNotified: false,
    lastPollError: "",
    isLocal: Boolean(input.isLocal) || !taskId,
    meta: mergeMeta(
      {
        fromCache: undefined,
        score: undefined,
        ragReference: "",
        candidates: undefined,
        lines: undefined,
      },
      input.meta
    ),
  };
}

export function upsertTask(input) {
  const backend = input.backend || "flask";
  const taskId =
    input.taskId === null || input.taskId === undefined
      ? null
      : String(input.taskId);
  const key =
    input.key ||
    (taskId ? taskKey(backend, taskId) : null);
  const existing = key ? tasks.get(key) : null;

  if (existing) {
    const existingTerminal = isTerminal(existing.status);
    const incomingTerminal = isTerminal(input.status);

    if (input.type) existing.type = input.type;
    if (input.sourceText) existing.sourceText = input.sourceText;
    if (input.targetLang) existing.targetLang = input.targetLang;
    if (input.sourceLang) existing.sourceLang = input.sourceLang;
    if (input.fileName) existing.fileName = input.fileName;
    if (input.meta) existing.meta = mergeMeta(existing.meta, input.meta);

    if (!existingTerminal || incomingTerminal) {
      if (input.status) existing.status = input.status;
      if (input.result !== undefined) existing.result = input.result;
      if (input.error !== undefined) existing.error = input.error;
      if (incomingTerminal) {
        existing.longRunning = false;
        existing.lastPollError = "";
      }
    }

    existing.updatedAt = new Date().toISOString();
    notify(existing);
    ensureScheduler();
    maybeStopScheduler();
    return existing;
  }

  const task = makeTask(input);
  tasks.set(task.key, task);
  notify(task);
  ensureScheduler();
  return task;
}

function applyJavaData(task, data) {
  if (task.status !== "pending") {
    return;
  }

  const status = String(data.status || "").toLowerCase();
  let changed = false;

  if (data.sourceText && !task.sourceText) {
    task.sourceText = String(data.sourceText);
    changed = true;
  }

  if (data.targetLang && !task.targetLang) {
    task.targetLang = String(data.targetLang);
    changed = true;
  }

  if (status === "done") {
    task.status = "done";
    task.result = data.result === null || data.result === undefined
      ? ""
      : String(data.result);
    task.error = "";
    task.longRunning = false;
    task.lastPollError = "";
    task.updatedAt = new Date().toISOString();
    changed = true;
  } else if (status === "failed") {
    task.status = "failed";
    task.error = String(data.error || data.result || "翻译失败");
    if (data.result !== null && data.result !== undefined) {
      task.result = String(data.result);
    }
    task.longRunning = false;
    task.lastPollError = "";
    task.updatedAt = new Date().toISOString();
    changed = true;
  } else if (task.lastPollError) {
    task.lastPollError = "";
    changed = true;
  }

  if (changed) {
    notify(task);
    maybeStopScheduler();
  }
}

function applyFlaskRecord(task, record) {
  if (task.status !== "pending") {
    return;
  }

  const status = String(record.status || "").toLowerCase();
  let changed = false;
  const meta = {};

  if (record.score !== null && record.score !== undefined) {
    meta.score = record.score;
  }
  if (record.rag_reference) {
    meta.ragReference = record.rag_reference;
  }
  if (record.candidates !== null && record.candidates !== undefined) {
    meta.candidates = record.candidates;
  }
  if (Array.isArray(record.lines)) {
    meta.lines = record.lines;
  }
  if (typeof record.from_cache === "boolean") {
    meta.fromCache = record.from_cache;
  }

  if (Object.keys(meta).length) {
    task.meta = mergeMeta(task.meta, meta);
    changed = true;
  }

  if (status === "done") {
    task.status = "done";
    task.result =
      record.result === null || record.result === undefined
        ? ""
        : String(record.result);
    task.error = "";
    task.longRunning = false;
    task.lastPollError = "";
    task.updatedAt = new Date().toISOString();
    changed = true;
  } else if (status === "failed") {
    task.status = "failed";
    task.error = String(record.result || record.error || "任务处理失败");
    task.longRunning = false;
    task.lastPollError = "";
    task.updatedAt = new Date().toISOString();
    changed = true;
  } else if (task.lastPollError) {
    task.lastPollError = "";
    changed = true;
  }

  if (changed) {
    notify(task);
    maybeStopScheduler();
  }
}

function shortTaskId(taskId) {
  const value = String(taskId || "");
  return value.length > 8 ? `${value.slice(0, 8)}…` : value || "未知任务";
}

async function pollJavaTask(task) {
  if (task.status !== "pending" || task.checking) {
    return;
  }

  task.checking = true;

  try {
    const data = await getJavaTask(task.taskId);

    if (task.status !== "pending") {
      return;
    }

    if (task.lastPollError) {
      task.lastPollError = "";
      task.networkNotified = false;
      notify(task);
    } else {
      task.networkNotified = false;
    }

    applyJavaData(task, data);
  } catch (error) {
    if (task.status !== "pending") {
      return;
    }

    task.lastPollError = error.message || "任务状态查询失败";

    if (!task.networkNotified) {
      task.networkNotified = true;
      showToast(
        `任务 ${shortTaskId(task.taskId)} 状态查询失败，正在重试`,
        "warning"
      );
      notify(task);
    }
  } finally {
    task.checking = false;
  }
}

async function pollFlaskBatch(pendingTasks) {
  if (flaskFetchInFlight || !pendingTasks.length) {
    return;
  }

  flaskFetchInFlight = true;

  try {
    const history = await getFlaskHistory();
    flaskNetworkNotified = false;

    const recordMap = new Map(
      history.map((record) => [String(record.task_id), record])
    );

    for (const task of pendingTasks) {
      if (task.status !== "pending") {
        continue;
      }

      const record = recordMap.get(String(task.taskId));

      if (record) {
        applyFlaskRecord(task, record);
      }
    }
  } catch (error) {
    if (!flaskNetworkNotified) {
      flaskNetworkNotified = true;
      showToast("Flask 任务状态查询失败，正在重试", "warning");
    }
  } finally {
    flaskFetchInFlight = false;
  }
}

function getActiveTasks() {
  return Array.from(tasks.values()).filter(
    (task) => task.status === "pending" && task.taskId
  );
}

function ensureScheduler() {
  if (scheduler === null && getActiveTasks().length) {
    scheduler = window.setInterval(tick, CONFIG.pollInterval);
  }
}

function maybeStopScheduler() {
  if (scheduler !== null && getActiveTasks().length === 0) {
    window.clearInterval(scheduler);
    scheduler = null;
  }
}

function tick() {
  const active = getActiveTasks();

  if (!active.length) {
    window.clearInterval(scheduler);
    scheduler = null;
    return;
  }

  const stillActive = [];

  for (const task of active) {
    task.pollCount += 1;

    if (task.pollCount === CONFIG.longRunningPolls) {
      task.longRunning = true;
      notify(task);
    }

    if (task.pollCount > CONFIG.maxPolls) {
      task.status = "timeout";
      task.longRunning = false;
      task.error = "任务处理超时，前端已停止轮询。";
      task.updatedAt = new Date().toISOString();
      notify(task);
      continue;
    }

    stillActive.push(task);
  }

  const javaTasks = stillActive.filter(
    (task) => task.backend === "java" && task.taskId
  );
  const flaskTasks = stillActive.filter(
    (task) => task.backend === "flask" && task.taskId
  );

  for (const task of javaTasks) {
    pollJavaTask(task);
  }

  if (flaskTasks.length) {
    pollFlaskBatch(flaskTasks);
  }

  if (!getActiveTasks().length) {
    maybeStopScheduler();
  }
}

export function stopAllPolling() {
  if (scheduler !== null) {
    window.clearInterval(scheduler);
    scheduler = null;
  }
}
