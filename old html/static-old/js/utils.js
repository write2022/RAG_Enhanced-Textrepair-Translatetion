export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) {
      continue;
    }

    if (key === "class" || key === "className") {
      node.className = value;
    } else if (key === "text") {
      node.textContent = String(value);
    } else if (key === "dataset" && typeof value === "object") {
      Object.assign(node.dataset, value);
    } else if (key === "style" && typeof value === "object") {
      Object.assign(node.style, value);
    } else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, "");
    } else {
      node.setAttribute(key, String(value));
    }
  }

  appendChildren(node, children);
  return node;
}

function appendChildren(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) {
      continue;
    }

    node.appendChild(
      child instanceof Node ? child : document.createTextNode(String(child))
    );
  }
}

export function getText(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

export function getCreatedAt(record) {
  return (
    record?.created_at ??
    record?.createdAt ??
    record?.time ??
    record?.finished_at ??
    null
  );
}

export function formatDateTime(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value) === false) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function truncate(text, maxLength = 96) {
  const normalized = getText(text).replace(/\s+/g, " ");

  if (!normalized) {
    return "—";
  }

  const chars = Array.from(normalized);

  if (chars.length <= maxLength) {
    return normalized;
  }

  return `${chars.slice(0, maxLength).join("")}…`;
}

export function countCharacters(text) {
  return Array.from(String(text || "")).length;
}

export function isImageTaskSource(value) {
  const source = getText(value);

  if (!source) {
    return false;
  }

  return /(?:^|[\\/])temp_[^\\/]+\.(?:png|jpe?g|gif|webp|bmp|svg)$/i.test(
    source
  );
}

export function getHistorySourceDisplay(record) {
  const source = getText(record?.source_text);

  if (isImageTaskSource(source)) {
    return "[图片任务]";
  }

  return source || "（无原文）";
}

export function getHistoryTaskType(record) {
  return isImageTaskSource(record?.source_text) ? "image" : "text";
}

export function statusInfo(status, options = {}) {
  const raw = getText(status).toLowerCase();
  const type = options.type || "text";
  const longRunning = Boolean(options.longRunning);

  if (raw === "pending") {
    return {
      key: "pending",
      label: longRunning
        ? "处理时间较长"
        : type === "image"
          ? "OCR 处理中"
          : "翻译中",
      tone: longRunning ? "warning" : "info",
    };
  }

  if (raw === "done") {
    return { key: "done", label: "已完成", tone: "success" };
  }

  if (raw === "failed") {
    return { key: "failed", label: "失败", tone: "danger" };
  }

  if (raw === "timeout") {
    return { key: "timeout", label: "已超时", tone: "danger" };
  }

  return { key: "unknown", label: "未知", tone: "neutral" };
}

export function formatFileSize(bytes) {
  const size = Number(bytes);

  if (!Number.isFinite(size) || size < 0) {
    return "—";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageFile(file) {
  if (!file) {
    return false;
  }

  if (file.type) {
    return file.type.startsWith("image/");
  }

  return /\.(png|jpe?g|gif|webp|bmp|svg|heic)$/i.test(file.name || "");
}

export function prettyValue(value) {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return JSON.stringify(JSON.parse(trimmed), null, 2);
      } catch (error) {
        return value;
      }
    }

    return value;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch (error) {
    return String(value);
  }
}

export async function copyText(text) {
  const value = String(text ?? "");

  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  try {
    if (!document.execCommand("copy")) {
      throw new Error("浏览器不允许复制文本");
    }
  } finally {
    textarea.remove();
  }
}

export async function readClipboardText() {
  if (!navigator.clipboard || !window.isSecureContext) {
    throw new Error("当前浏览器环境不支持读取剪贴板");
  }

  return navigator.clipboard.readText();
}
