import { h, statusInfo } from "./utils.js";

const SVG_ATTRS =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const ICONS = {
  workbench: `<svg ${SVG_ATTRS}><path d="M4 5h10M9 3v2M6 5c1 4 5 8 9 9M14 5c-1 4-5 8-9 9"/><path d="M14 19l3-8 3 8M15 16h4"/></svg>`,
  files: `<svg ${SVG_ATTRS}><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v5h5"/><path d="M10 13h4M10 17h4"/></svg>`,
  history: `<svg ${SVG_ATTRS}><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg>`,
  tasks: `<svg ${SVG_ATTRS}><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>`,
  glossary: `<svg ${SVG_ATTRS}><path d="M5 5a2 2 0 0 1 2-2h12v16H7a2 2 0 0 0-2 2z"/><path d="M5 5v14"/><path d="M9 7h6M9 11h6"/></svg>`,
  dead: `<svg ${SVG_ATTRS}><path d="M12 3 2.5 20h19L12 3z"/><path d="M12 9v5M12 17h.01"/></svg>`,
  status: `<svg ${SVG_ATTRS}><path d="M3 12h4l2-6 4 12 2-6h6"/></svg>`,
  settings: `<svg ${SVG_ATTRS}><path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="14" cy="18" r="2"/></svg>`,
  menu: `<svg ${SVG_ATTRS}><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  close: `<svg ${SVG_ATTRS}><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  refresh: `<svg ${SVG_ATTRS}><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/></svg>`,
  copy: `<svg ${SVG_ATTRS}><rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4"/></svg>`,
  upload: `<svg ${SVG_ATTRS}><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>`,
  image: `<svg ${SVG_ATTRS}><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L9 18"/></svg>`,
  translate: `<svg ${SVG_ATTRS}><path d="M4 5h10M9 3v2M6 5c1 4 5 8 9 9M14 5c-1 4-5 8-9 9"/><path d="M14 19l3-8 3 8M15 16h4"/></svg>`,
  alert: `<svg ${SVG_ATTRS}><path d="M12 4 3 20h18L12 4z"/><path d="M12 10v4M12 17h.01"/></svg>`,
  check: `<svg ${SVG_ATTRS}><path d="m5 12 4 4L19 6"/></svg>`,
  info: `<svg ${SVG_ATTRS}><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>`,
  trash: `<svg ${SVG_ATTRS}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>`,
  paste: `<svg ${SVG_ATTRS}><rect x="6" y="4" width="12" height="17" rx="1.5"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h4"/></svg>`,
  arrowRight: `<svg ${SVG_ATTRS}><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  external: `<svg ${SVG_ATTRS}><path d="M14 4h6v6M20 4 10 14"/><path d="M18 13v6H5V6h6"/></svg>`,
};

export function icon(name, size = 18) {
  const span = h("span", { class: "icon", "aria-hidden": "true" });
  span.innerHTML = ICONS[name] || "";
  span.style.width = `${size}px`;
  span.style.height = `${size}px`;
  return span;
}

export function button(label, options = {}) {
  const {
    variant = "secondary",
    iconName = null,
    onClick,
    disabled = false,
    title,
    ariaLabel,
    type = "button",
    className = "",
  } = options;

  return h(
    "button",
    {
      type,
      class: ["btn", `btn--${variant}`, className].filter(Boolean).join(" "),
      disabled,
      title,
      "aria-label": ariaLabel,
      onClick,
    },
    iconName ? icon(iconName, 16) : null,
    h("span", { text: label })
  );
}

export function badge(text, tone = "neutral", title) {
  return h("span", { class: `badge badge--${tone}`, title }, text);
}

export function statusBadge(status, options = {}) {
  const state = statusInfo(status, options);
  return badge(state.label, state.tone);
}

export function pageHeader(title, subtitle, actions = []) {
  return h(
    "div",
    { class: "page-header" },
    h(
      "div",
      { class: "page-header-copy" },
      h("h1", { text: title }),
      subtitle ? h("p", { text: subtitle }) : null
    ),
    actions.length
      ? h("div", { class: "page-actions" }, actions)
      : null
  );
}

export function alertBox(type, title, description) {
  const iconName = type === "success" ? "check" : type === "info" ? "info" : "alert";

  return h(
    "div",
    { class: `alert alert--${type}` },
    h("span", { class: "alert__icon" }, icon(iconName, 18)),
    h(
      "div",
      { class: "alert__content" },
      title ? h("strong", { text: title }) : null,
      description ? h("p", { text: description }) : null
    )
  );
}

export function emptyState(options) {
  const {
    iconName = "info",
    title,
    description,
    actions = [],
  } = options;

  return h(
    "div",
    { class: "empty-state" },
    h("div", { class: "empty-state__icon" }, icon(iconName, 24)),
    h("h2", { text: title }),
    description ? h("p", { text: description }) : null,
    actions.length
      ? h("div", { class: "empty-state__actions" }, actions)
      : null
  );
}

export function loadingBlock(text = "加载中…") {
  return h(
    "div",
    { class: "loading-inline" },
    h("span", { class: "spinner", "aria-hidden": "true" }),
    h("span", { text })
  );
}

export function showToast(message, type = "info", options = {}) {
  const root = document.getElementById("toast-root");

  if (!root) {
    return;
  }

  const safeType = ["success", "error", "warning", "info"].includes(type)
    ? type
    : "info";
  const iconName =
    safeType === "success"
      ? "check"
      : safeType === "error" || safeType === "warning"
        ? "alert"
        : "info";

  const toast = h(
    "div",
    {
      class: `toast toast--${safeType}`,
      role: safeType === "error" ? "alert" : "status",
    },
    h("span", { class: "toast__icon" }, icon(iconName, 18)),
    h("span", { class: "toast__message", text: message })
  );

  let removed = false;
  const remove = () => {
    if (removed) {
      return;
    }

    removed = true;
    toast.classList.remove("is-visible");
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 180);
  };

  const close = h(
    "button",
    {
      type: "button",
      class: "toast__close",
      "aria-label": "关闭通知",
      onClick: remove,
    },
    icon("close", 14)
  );

  toast.appendChild(close);
  root.appendChild(toast);
  window.requestAnimationFrame(() => toast.classList.add("is-visible"));
  window.setTimeout(remove, options.duration ?? 3800);
}

let modalSequence = 0;
let activeModal = null;

function getFocusable(container) {
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((element) => !element.hidden && element.offsetParent !== null);
}

export function openModal(options) {
  const {
    title,
    body,
    footer = [],
    size = "md",
    initialFocus = null,
    onClose = null,
  } = options;

  if (activeModal) {
    activeModal.close();
  }

  const root = document.getElementById("modal-root");

  if (!root) {
    return null;
  }

  const previousFocus = document.activeElement;
  const titleId = `ls-modal-title-${++modalSequence}`;
  let controller;

  const closeButton = h(
    "button",
    {
      type: "button",
      class: "modal-close",
      "aria-label": "关闭",
      onClick: () => controller.close(),
    },
    icon("close", 18)
  );

  const panel = h(
    "div",
    {
      class: `modal-panel modal-panel--${size}`,
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": titleId,
      tabindex: "-1",
    },
    h(
      "div",
      { class: "modal-header" },
      h("h2", { id: titleId, class: "modal-title", text: title }),
      closeButton
    ),
    h("div", { class: "modal-body" }, body),
    footer.length ? h("div", { class: "modal-footer" }, footer) : null
  );

  const backdrop = h(
    "div",
    {
      class: "modal-backdrop",
      onClick: (event) => {
        if (event.target === backdrop) {
          controller.close();
        }
      },
    },
    panel
  );

  let closed = false;

  const onKeydown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      controller.close();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusable = getFocusable(panel);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  controller = {
    backdrop,
    panel,
    close() {
      if (closed) {
        return;
      }

      closed = true;
      document.removeEventListener("keydown", onKeydown);
      backdrop.remove();
      document.body.classList.remove("modal-open");

      if (activeModal === controller) {
        activeModal = null;
      }

      if (previousFocus && typeof previousFocus.focus === "function") {
        previousFocus.focus();
      }

      if (typeof onClose === "function") {
        onClose();
      }
    },
  };

  activeModal = controller;
  root.appendChild(backdrop);
  document.body.classList.add("modal-open");
  document.addEventListener("keydown", onKeydown);

  const focusTarget = initialFocus
    ? panel.querySelector(initialFocus)
    : getFocusable(panel)[0] || panel;

  window.setTimeout(() => {
    if (focusTarget && !closed) {
      focusTarget.focus();
    }
  }, 0);

  return controller;
}

export function confirmDialog(options) {
  const {
    title = "确认操作",
    message,
    confirmLabel = "确认",
    cancelLabel = "取消",
    tone = "primary",
  } = options;

  return new Promise((resolve) => {
    let settled = false;
    let controller = null;

    const finish = (value) => {
      if (settled) {
        return;
      }

      settled = true;
      resolve(value);
    };

    const cancelButton = h(
      "button",
      {
        type: "button",
        class: "btn btn--secondary",
        onClick: () => {
          finish(false);
          controller?.close();
        },
      },
      cancelLabel
    );

    const confirmButton = h(
      "button",
      {
        type: "button",
        class: `btn btn--${tone}`,
        onClick: () => {
          finish(true);
          controller?.close();
        },
      },
      confirmLabel
    );

    controller = openModal({
      title,
      size: "sm",
      body: h("p", { class: "confirm-message", text: message }),
      footer: [cancelButton, confirmButton],
      initialFocus: `.modal-footer .btn--${tone}`,
      onClose: () => finish(false),
    });
  });
}

export function openDetailsModal(options) {
  const { title, fields = [], sections = [], size = "lg" } = options;

  const body = h(
    "div",
    { class: "details-content" },
    fields.length
      ? h(
          "dl",
          { class: "kv-grid" },
          fields.map((field) => [
            h("dt", { text: field.label }),
            h(
              "dd",
              {},
              field.value instanceof Node
                ? field.value
                : String(field.value ?? "—")
            ),
          ])
        )
      : null,
    sections.map((section) =>
      h(
        "section",
        { class: "details-section" },
        h("h3", { text: section.title }),
        h("pre", { class: "pre-block", text: section.text || "—" })
      )
    )
  );

  let controller = null;

  const closeButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--secondary",
      onClick: () => controller?.close(),
    },
    "关闭"
  );

  controller = openModal({
    title,
    size,
    body,
    footer: [closeButton],
  });

  return controller;
}
