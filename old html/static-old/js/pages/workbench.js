import { CONFIG } from "../config.js";
import { getDefaultTargetLang } from "../preferences.js";
import { submitJavaTask, uploadFlaskImage } from "../api.js";
import { getTask, subscribeTasks, upsertTask } from "../store.js";
import {
  h,
  getText,
  countCharacters,
  formatFileSize,
  isImageFile,
  prettyValue,
  copyText,
  readClipboardText,
} from "../utils.js";
import {
  icon,
  statusBadge,
  showToast,
  pageHeader,
  loadingBlock,
  alertBox,
  badge,
} from "../ui.js";

const TEXT_MODES = ["text", "image"];

export function createWorkbenchPage() {
  const state = {
    mode: "text",
    sourceLang: "auto",
    targetLang: getDefaultTargetLang(),
    sourceText: "",
    selectedFile: null,
    previewUrl: null,
    activeTaskKey: null,
    submitting: false,
    submitKind: null,
    localError: "",
  };

  const sourceLangSelect = h(
    "select",
    {
      class: "select",
      id: "workbench-source-lang",
      "aria-label": "源语言",
      title: "源语言选择和自动检测当前仅作为工作台标记，Java 接口只接收 targetLang",
    },
    CONFIG.sourceLanguages.map((lang) =>
      h("option", { value: lang.value, text: lang.label })
    )
  );
  sourceLangSelect.value = state.sourceLang;

  const targetLangSelect = h(
    "select",
    {
      class: "select",
      id: "workbench-target-lang",
      "aria-label": "目标语言",
    },
    CONFIG.targetLanguages.map((lang) =>
      h("option", { value: lang.value, text: lang.label })
    )
  );
  targetLangSelect.value = state.targetLang;

  const translateLabel = h("span", { text: "翻译" });
  const translateButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--primary workbench-translate-btn",
      onClick: () => translateCurrent(),
    },
    icon("translate", 16),
    translateLabel
  );

  const modeButtons = TEXT_MODES.map((mode) =>
    h(
      "button",
      {
        type: "button",
        class: "segmented__btn",
        dataset: { mode },
        onClick: () => setMode(mode),
      },
      icon(mode === "image" ? "image" : "translate", 15),
      h("span", { text: mode === "image" ? "图片翻译" : "文本翻译" })
    )
  );

  const sourceTextarea = h("textarea", {
    class: "source-textarea",
    maxlength: "5000",
    placeholder: "在此输入待翻译文本，支持粘贴或拖入文本…",
    spellcheck: "false",
    "aria-label": "待翻译文本",
    onInput: () => {
      state.sourceText = sourceTextarea.value;
      updateCharCount();
      updateActionState();
    },
  });

  const fileInput = h("input", {
    type: "file",
    accept: "image/*",
    hidden: true,
    onChange: () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = "";

      if (file) {
        handleImageSelect(file);
      }
    },
  });

  const dropzoneTitle = h("strong", { text: "点击选择或拖拽图片到此处" });
  const dropzoneSubtitle = h("span", {
    text: "支持 PNG、JPG、WEBP、GIF 等图片格式",
  });
  const imageEmpty = h(
    "div",
    { class: "dropzone-empty" },
    h("div", { class: "dropzone-icon" }, icon("image", 28)),
    dropzoneTitle,
    dropzoneSubtitle
  );
  const previewImage = h("img", {
    class: "preview-image",
    alt: "待翻译图片预览",
  });
  const previewMeta = h("div", { class: "preview-meta" });
  const imagePreviewBox = h(
    "div",
    { class: "dropzone-preview", hidden: true },
    previewImage,
    previewMeta
  );

  const dropzone = h(
    "div",
    {
      class: "image-dropzone",
      role: "button",
      tabindex: "0",
      "aria-label": "选择图片",
      onClick: () => {
        if (!state.submitting) {
          fileInput.click();
        }
      },
      onKeydown: (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();

          if (!state.submitting) {
            fileInput.click();
          }
        }
      },
      onDragover: (event) => {
        event.preventDefault();
        if (!state.submitting) {
          dropzone.classList.add("is-dragover");
        }
      },
      onDragleave: () => dropzone.classList.remove("is-dragover"),
      onDrop: (event) => {
        event.preventDefault();
        dropzone.classList.remove("is-dragover");

        if (state.submitting) {
          return;
        }

        const file = event.dataTransfer && event.dataTransfer.files[0];

        if (file) {
          handleImageSelect(file);
        }
      },
    },
    imageEmpty,
    imagePreviewBox
  );

  const sourceBody = h(
    "div",
    { class: "editor-body source-body" },
    sourceTextarea,
    dropzone,
    fileInput
  );

  const pasteButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      title: "从剪贴板粘贴文本",
      onClick: async () => {
        try {
          const text = await readClipboardText();

          if (!text) {
            showToast("剪贴板中没有可用文本", "info");
            return;
          }

          state.sourceText = text;
          sourceTextarea.value = text;
          updateCharCount();
          updateActionState();
          sourceTextarea.focus();
        } catch (error) {
          showToast(
            "无法读取剪贴板，请直接在文本框中粘贴",
            "warning"
          );
          sourceTextarea.focus();
        }
      },
    },
    icon("paste", 16),
    h("span", { text: "粘贴" })
  );

  const clearTextButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      onClick: () => {
        if (state.submitting) {
          return;
        }

        state.sourceText = "";
        sourceTextarea.value = "";
        resetResult();
        updateCharCount();
        updateActionState();
        sourceTextarea.focus();
      },
    },
    icon("trash", 16),
    h("span", { text: "清空" })
  );

  const imageEntryButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      title: "切换到图片翻译",
      onClick: () => {
        setMode("image");
        fileInput.click();
      },
    },
    icon("image", 16),
    h("span", { text: "图片翻译" })
  );

  const chooseImageButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      onClick: () => {
        if (!state.submitting) {
          fileInput.click();
        }
      },
    },
    icon("upload", 16),
    h("span", { text: "选择图片" })
  );

  const clearImageButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      onClick: () => {
        if (state.submitting) {
          return;
        }

        clearImage();
        resetResult();
        updateActionState();
      },
    },
    icon("trash", 16),
    h("span", { text: "移除图片" })
  );

  const sourceActions = h(
    "div",
    { class: "editor-actions" },
    pasteButton,
    clearTextButton,
    imageEntryButton,
    chooseImageButton,
    clearImageButton
  );

  const charCount = h("span", { class: "char-count", text: "0 字" });

  const sourcePanel = h(
    "section",
    { class: "editor-panel" },
    h(
      "div",
      { class: "editor-header" },
      h("div", { class: "editor-title-wrap" }, h("h2", { text: "原文" })),
      sourceActions
    ),
    sourceBody,
    h("div", { class: "editor-footer" }, charCount)
  );

  const resultDisplay = h("div", { class: "result-display" });
  const statusSlot = h("span", { class: "result-status-slot" });

  const copyButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      onClick: async () => {
        const task = getActiveTask();

        if (!task || task.status !== "done" || !task.result) {
          return;
        }

        try {
          await copyText(task.result);
          showToast("译文已复制", "success");
        } catch (error) {
          showToast(error.message || "复制失败", "error");
        }
      },
    },
    icon("copy", 16),
    h("span", { text: "复制译文" })
  );

  const retranslateButton = h(
    "button",
    {
      type: "button",
      class: "btn btn--ghost btn--sm",
      onClick: () => translateCurrent(),
    },
    icon("refresh", 16),
    h("span", { text: "重新翻译" })
  );

  const auxContent = h("div", { class: "aux-content" });
  const auxPanel = h(
    "details",
    { class: "aux-panel" },
    h(
      "summary",
      { class: "aux-summary" },
      icon("info", 15),
      h("span", { text: "翻译辅助信息" })
    ),
    auxContent
  );

  const resultPanel = h(
    "section",
    { class: "editor-panel" },
    h(
      "div",
      { class: "editor-header" },
      h(
        "div",
        { class: "editor-title-wrap" },
        h("h2", { text: "译文" }),
        statusSlot
      ),
      h("div", { class: "editor-actions" }, copyButton, retranslateButton)
    ),
    h("div", { class: "editor-body result-body" }, resultDisplay),
    auxPanel
  );

  const root = h(
    "section",
    { class: "page workbench-page" },
    pageHeader(
      "翻译工作台",
      "双栏编辑体验，文本与图片翻译通过异步任务处理。",
      [
        h(
          "a",
          { class: "btn btn--secondary", href: "#/tasks" },
          icon("tasks", 16),
          h("span", { text: "任务中心" })
        ),
      ]
    ),
    h(
      "div",
      { class: "panel workbench-toolbar" },
      h(
        "label",
        { class: "field workbench-field" },
        h("span", { class: "field-label", text: "源语言" }),
        sourceLangSelect
      ),
      h(
        "label",
        { class: "field workbench-field" },
        h("span", { class: "field-label", text: "目标语言" }),
        targetLangSelect
      ),
      h("div", { class: "workbench-toolbar-divider" }),
      h("div", { class: "segmented", role: "tablist", "aria-label": "翻译模式" }, modeButtons),
      h("div", { class: "toolbar-spacer" }),
      translateButton,
      h(
        "p",
        { class: "workbench-toolbar-note" },
        "源语言选择与自动检测暂未接入 Java 接口，当前仅作工作台标记；请求只发送 targetLang，已支持目标语言：中文、英文。"
      )
    ),
    h("div", { class: "workbench-grid" }, sourcePanel, resultPanel)
  );

  function getActiveTask() {
    return state.activeTaskKey ? getTask(state.activeTaskKey) : null;
  }

  function updateCharCount() {
    if (state.mode === "image") {
      if (state.selectedFile) {
        charCount.textContent = `${state.selectedFile.name} · ${formatFileSize(state.selectedFile.size)}`;
      } else {
        charCount.textContent = "未选择图片";
      }
      return;
    }

    charCount.textContent = `${countCharacters(state.sourceText)} 字`;
  }

  function hasSource() {
    if (state.mode === "text") {
      return state.sourceText.trim().length > 0;
    }

    return Boolean(state.selectedFile);
  }

  function updateActionState() {
    const busy = state.submitting;
    const sourceReady = hasSource();
    const task = getActiveTask();
    const hasResult = Boolean(task && task.status === "done" && task.result);

    sourceLangSelect.disabled = busy;
    targetLangSelect.disabled = busy;
    sourceTextarea.disabled = busy;
    fileInput.disabled = busy;
    dropzone.classList.toggle("is-disabled", busy);
    dropzone.setAttribute("aria-disabled", String(busy));
    pasteButton.disabled = busy;
    clearTextButton.disabled = busy;
    imageEntryButton.disabled = busy;
    chooseImageButton.disabled = busy;
    clearImageButton.disabled = busy;
    translateButton.disabled = busy || !sourceReady;
    retranslateButton.disabled = busy || !sourceReady;
    copyButton.disabled = !hasResult;
    translateLabel.textContent = busy ? "提交中…" : "翻译";

    for (const button of modeButtons) {
      button.disabled = busy;
    }

    updateCharCount();
  }

  function setMode(mode) {
    if (!TEXT_MODES.includes(mode) || state.mode === mode) {
      return;
    }

    state.mode = mode;
    renderMode();
    renderResult();
    updateActionState();
  }

  function renderMode() {
    const isText = state.mode === "text";

    sourceTextarea.hidden = !isText;
    dropzone.hidden = isText;
    pasteButton.hidden = !isText;
    clearTextButton.hidden = !isText;
    imageEntryButton.hidden = !isText;
    chooseImageButton.hidden = isText;
    clearImageButton.hidden = isText;

    for (const button of modeButtons) {
      const active = button.dataset.mode === state.mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    }

    updateCharCount();
  }

  function revokePreview() {
    if (state.previewUrl) {
      URL.revokeObjectURL(state.previewUrl);
      state.previewUrl = null;
    }
  }

  function clearImage() {
    revokePreview();
    state.selectedFile = null;
    previewImage.removeAttribute("src");
    imagePreviewBox.hidden = true;
    imageEmpty.hidden = false;
    updateCharCount();
  }

  function resetResult() {
    state.activeTaskKey = null;
    state.localError = "";
    renderResult();
  }

  function handleImageSelect(file) {
    if (!isImageFile(file)) {
      showToast("请选择图片文件", "warning");
      return;
    }

    revokePreview();
    try {
      state.previewUrl = URL.createObjectURL(file);
    } catch (error) {
      state.selectedFile = null;
      showToast("无法生成图片预览，请更换图片重试", "error");
      return;
    }

    state.selectedFile = file;
    previewImage.src = state.previewUrl;
    previewMeta.textContent = `${file.name} · ${formatFileSize(file.size)}`;
    imageEmpty.hidden = true;
    imagePreviewBox.hidden = false;
    state.mode = "image";
    renderMode();
    updateActionState();
  }

  async function translateCurrent() {
    if (state.submitting) {
      return;
    }

    if (state.mode === "text") {
      const text = state.sourceText.trim();

      if (!text) {
        showToast("请先输入需要翻译的文本", "warning");
        sourceTextarea.focus();
        return;
      }

      await submitText(text);
      return;
    }

    if (!state.selectedFile) {
      showToast("请先选择一张图片", "warning");
      return;
    }

    await submitImage(state.selectedFile);
  }

  async function submitText(text) {
    state.submitting = true;
    state.submitKind = "text";
    state.localError = "";
    updateActionState();
    renderResult();

    try {
      const data = await submitJavaTask(text, state.targetLang);
      const status = getText(data.status).toLowerCase();
      const taskId = getText(data.taskId);

      if (status === "pending" || status === "done" || status === "failed") {
        if (!taskId) {
          throw new Error("Java 接口未返回 taskId");
        }

        const error =
          status === "failed"
            ? getText(data.error) || getText(data.result) || "翻译失败"
            : "";
        const result = getText(data.result);
        const task = upsertTask({
          backend: "java",
          taskId,
          type: "text",
          status,
          sourceText: text,
          sourceLang: state.sourceLang,
          targetLang: state.targetLang,
          result,
          error,
        });

        state.activeTaskKey = task.key;
      } else {
        throw new Error("Java 接口返回了无法识别的任务状态");
      }

      state.localError = "";
    } catch (error) {
      console.error("提交文本翻译任务失败:", error);
      state.activeTaskKey = null;
      state.localError = error.message || "提交失败";
      showToast(state.localError, "error");
    } finally {
      state.submitting = false;
      state.submitKind = null;
      updateActionState();
      renderResult();
    }
  }

  async function submitImage(file) {
    state.submitting = true;
    state.submitKind = "image";
    state.localError = "";
    updateActionState();
    renderResult();

    try {
      const data = await uploadFlaskImage(file, state.targetLang);
      const status = getText(data.status).toLowerCase();
      const taskId = getText(data.task_id);

      if (status === "done" && data.from_cache === true) {
        const task = upsertTask({
          backend: "flask",
          type: "image",
          status: "done",
          fileName: file.name,
          sourceLang: state.sourceLang,
          targetLang: state.targetLang,
          result: getText(data.result),
          meta: { fromCache: true },
        });
        state.activeTaskKey = task.key;
      } else if (status === "pending") {
        if (!taskId) {
          throw new Error("Flask 接口未返回 task_id");
        }

        const task = upsertTask({
          backend: "flask",
          taskId,
          type: "image",
          status: "pending",
          fileName: file.name,
          sourceLang: state.sourceLang,
          targetLang: state.targetLang,
        });
        state.activeTaskKey = task.key;
      } else if (status === "done") {
        const task = upsertTask({
          backend: "flask",
          taskId: taskId || null,
          type: "image",
          status: "done",
          fileName: file.name,
          sourceLang: state.sourceLang,
          targetLang: state.targetLang,
          result: getText(data.result),
        });
        state.activeTaskKey = task.key;
      } else if (status === "failed") {
        const message =
          getText(data.error) ||
          getText(data.result) ||
          getText(data.message) ||
          "图片任务失败";

        if (taskId) {
          const task = upsertTask({
            backend: "flask",
            taskId,
            type: "image",
            status: "failed",
            fileName: file.name,
            sourceLang: state.sourceLang,
            targetLang: state.targetLang,
            error: message,
          });
          state.activeTaskKey = task.key;
        } else {
          throw new Error(message);
        }
      } else {
        throw new Error("无法识别的图片任务响应状态");
      }

      state.localError = "";
      showToast(
        status === "done" && data.from_cache === true
          ? "已从缓存返回图片翻译结果"
          : "图片任务已提交",
        "success"
      );
    } catch (error) {
      console.error("提交图片翻译任务失败:", error);
      const failedTaskId =
        error && error.payload && error.payload.task_id
          ? String(error.payload.task_id)
          : "";

      if (failedTaskId) {
        const task = upsertTask({
          backend: "flask",
          taskId: failedTaskId,
          type: "image",
          status: "failed",
          fileName: file.name,
          sourceLang: state.sourceLang,
          targetLang: state.targetLang,
          error: error.message || "图片任务失败",
        });
        state.activeTaskKey = task.key;
        state.localError = "";
      } else {
        state.activeTaskKey = null;
        state.localError = error.message || "图片任务提交失败";
      }

      showToast(state.localError || error.message || "图片上传失败", "error");
    } finally {
      state.submitting = false;
      state.submitKind = null;
      updateActionState();
      renderResult();
    }
  }

  function auxItem(label, value) {
    return h(
      "div",
      { class: "aux-item" },
      h("div", { class: "aux-label", text: label }),
      h("div", { class: "aux-value" }, value instanceof Node ? value : String(value))
    );
  }

  function renderAux(task) {
    auxContent.replaceChildren();

    if (!task) {
      auxContent.appendChild(
        h("p", {
          class: "aux-empty",
          text: "翻译完成后，这里将展示后端实际返回的质量评分、RAG 术语、候选译文、缓存命中与 OCR 信息。",
        })
      );
      return;
    }

    const meta = task.meta || {};
    const hasRag = Boolean(meta.ragReference);
    const fields = [
      [
        "翻译质量评分",
        meta.score !== undefined && meta.score !== null
          ? String(meta.score)
          : "接口未返回",
      ],
      [
        "RAG 检索到的相关术语",
        hasRag ? h("pre", { class: "aux-pre", text: prettyValue(meta.ragReference) }) : "接口未返回",
      ],
      [
        "参考翻译内容",
        meta.candidates !== undefined && meta.candidates !== null
          ? h("pre", { class: "aux-pre", text: prettyValue(meta.candidates) })
          : "接口未返回",
      ],
      [
        "术语匹配信息",
        hasRag ? "后端已返回 RAG 引用（见上）" : "接口未返回",
      ],
      [
        "Redis 缓存命中情况",
        meta.fromCache === true
          ? "命中（from_cache = true）"
          : meta.fromCache === false
            ? "未命中（from_cache = false）"
            : "接口未返回",
      ],
      [
        "OCR 原文识别结果",
        Array.isArray(meta.lines) && meta.lines.length
          ? h("pre", { class: "aux-pre", text: meta.lines.join("\n") })
          : "接口未返回",
      ],
    ];

    for (const [label, value] of fields) {
      auxContent.appendChild(auxItem(label, value));
    }

    auxContent.appendChild(
      h("p", {
        class: "aux-note",
        text: "仅展示后端实际返回的字段；部分 Java 状态接口当前未提供评分、RAG、缓存与 OCR 信息，因此显示为“接口未返回”。",
      })
    );
  }

  function renderResult() {
    const task = getActiveTask();
    const busy = state.submitting;

    statusSlot.replaceChildren();
    resultDisplay.replaceChildren();

    if (busy) {
      statusSlot.appendChild(badge("提交中", "info"));
      resultDisplay.appendChild(
        loadingBlock(
          state.submitKind === "image"
            ? "正在上传图片并提交任务…"
            : "正在提交翻译任务…"
        )
      );
      copyButton.disabled = true;
      retranslateButton.disabled = true;
      renderAux(null);
      updateCharCount();
      return;
    }

    if (state.localError) {
      statusSlot.appendChild(badge("失败", "danger"));
      resultDisplay.appendChild(
        alertBox("danger", "翻译请求失败", state.localError)
      );
      copyButton.disabled = true;
      updateCharCount();
      renderAux(null);
      return;
    }

    if (!task) {
      statusSlot.appendChild(badge("等待输入", "neutral"));
      resultDisplay.appendChild(
        h("div", { class: "result-placeholder" }, [
          h("div", { class: "result-placeholder-icon" }, icon("translate", 28)),
          h("strong", { text: "译文将在此处显示" }),
          h("p", {
            text: "输入文本或选择图片后，点击“翻译”提交任务。",
          }),
        ])
      );
      copyButton.disabled = true;
      renderAux(null);
      updateActionState();
      return;
    }

    const info = statusBadge(task.status, {
      type: task.type,
      longRunning: task.longRunning,
    });
    statusSlot.appendChild(info);

    if (task.status === "pending") {
      const loadingText =
        task.type === "image"
          ? "图片已提交，正在进行 OCR 与翻译，请稍候…"
          : "正在翻译，请稍候…";
      resultDisplay.appendChild(loadingBlock(loadingText));

      if (task.longRunning) {
        resultDisplay.appendChild(
          h("p", {
            class: "result-warning",
            text: "处理时间较长，前端仍在继续等待任务结果。",
          })
        );
      }

      if (task.lastPollError) {
        resultDisplay.appendChild(
          h("p", {
            class: "result-warning",
            text: "任务状态查询暂时失败，前端正在自动重试。",
          })
        );
      }
    } else if (task.status === "done") {
      const sourceChanged =
        task.type === "text" &&
        task.sourceText &&
        state.mode === "text" &&
        state.sourceText.trim() !== task.sourceText;

      if (sourceChanged) {
        resultDisplay.appendChild(
          h("p", {
            class: "result-stale-note",
            text: "原文已修改，当前译文对应上次提交的内容。",
          })
        );
      }

      if (task.result) {
        resultDisplay.appendChild(
          h("div", { class: "result-text", text: task.result })
        );
      } else {
        resultDisplay.appendChild(
          h("p", {
            class: "result-empty-text",
            text: "后端未返回译文内容。",
          })
        );
      }
    } else if (task.status === "failed" || task.status === "timeout") {
      resultDisplay.appendChild(
        alertBox("danger", "翻译失败", task.error || "任务处理失败")
      );
    }

    renderAux(task);
    updateActionState();
  }

  // 使结果区和源语言/目标语言切换保持同步
  sourceLangSelect.addEventListener("change", () => {
    state.sourceLang = sourceLangSelect.value;
  });

  targetLangSelect.addEventListener("change", () => {
    state.targetLang = targetLangSelect.value;
  });

  const onPreferenceChange = (event) => {
    const value = event.detail && event.detail.defaultTargetLang;

    if (value && CONFIG.targetLanguages.some((lang) => lang.value === value)) {
      state.targetLang = value;
      targetLangSelect.value = value;
    }
  };

  window.addEventListener("preferences:changed", onPreferenceChange);

  const onBeforeUnload = () => {
    revokePreview();
  };

  window.addEventListener("beforeunload", onBeforeUnload);

  const unsubscribe = subscribeTasks((task) => {
    if (!task || task.key === state.activeTaskKey) {
      renderResult();
    }
  });

  // 初始化
  renderMode();
  updateActionState();
  renderResult();

  return {
    element: root,
    onShow: () => {
      updateActionState();
      renderResult();
    },
    onHide: () => {},
    destroy: () => {
      unsubscribe();
      window.removeEventListener("preferences:changed", onPreferenceChange);
      window.removeEventListener("beforeunload", onBeforeUnload);
      revokePreview();
    },
  };
}
