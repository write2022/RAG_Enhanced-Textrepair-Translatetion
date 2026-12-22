import { h } from "../utils.js";
import { icon, pageHeader, badge } from "../ui.js";

export function createFileTranslationPage() {
  const documentFormats = ["PDF", "DOCX", "XLSX", "PPTX", "TXT"];

  const imageOcrCard = h(
    "section",
    {
      class: "panel capability-card capability-card--available",
      "aria-labelledby": "capability-image-ocr-title",
    },
    h(
      "div",
      { class: "capability-header" },
      h(
        "div",
        { class: "capability-icon capability-icon--available" },
        icon("image", 24)
      ),
      h(
        "div",
        { class: "capability-heading" },
        h(
          "div",
          { class: "capability-title-row" },
          h("h2", { id: "capability-image-ocr-title", text: "图片 OCR 翻译" }),
          badge("已支持", "success")
        )
      )
    ),
    h("p", {
      class: "capability-description",
      text: "上传图片后，识别图片中的文字并翻译为当前选择的目标语言。该能力在“翻译工作台”的“图片翻译”模式中使用。",
    }),
    h(
      "ul",
      { class: "capability-list" },
      h("li", { text: "支持图片预览与文件名展示" }),
      h("li", { text: "支持选择目标语言" }),
      h("li", { text: "支持异步任务状态、翻译结果与失败提示" })
    ),
    h(
      "div",
      { class: "capability-actions" },
      h(
        "a",
        { class: "btn btn--primary", href: "#/workbench" },
        icon("image", 16),
        h("span", { text: "前往工作台使用图片翻译" })
      ),
      h(
        "a",
        { class: "btn btn--secondary", href: "#/history" },
        icon("history", 16),
        h("span", { text: "查看已有历史" })
      )
    )
  );

  const documentCard = h(
    "section",
    {
      class: "panel capability-card capability-card--pending",
      "aria-labelledby": "capability-document-title",
    },
    h(
      "div",
      { class: "capability-header" },
      h("div", { class: "capability-icon" }, icon("files", 24)),
      h(
        "div",
        { class: "capability-heading" },
        h(
          "div",
          { class: "capability-title-row" },
          h("h2", { id: "capability-document-title", text: "文档翻译" }),
          badge("待接入", "neutral")
        )
      )
    ),
    h("p", {
      class: "capability-description",
      text: "PDF、DOCX、XLSX、PPTX、TXT 等文档的解析与翻译接口尚未接入。本页面不会触发文档上传或任务提交。",
    }),
    h(
      "div",
      { class: "capability-format-block" },
      h("span", { class: "capability-sublabel", text: "待接入文档类型" }),
      h(
        "div",
        { class: "format-list" },
        documentFormats.map((format) =>
          h(
            "span",
            { class: "format-chip" },
            format,
            badge("待接入", "neutral")
          )
        )
      )
    ),
    h(
      "div",
      { class: "capability-actions" },
      h(
        "button",
        {
          type: "button",
          class: "btn btn--secondary",
          disabled: true,
          title: "文档翻译接口尚未接入",
        },
        icon("upload", 16),
        h("span", { text: "上传文档（待接入）" })
      )
    )
  );

  const root = h(
    "section",
    { class: "page file-page" },
    pageHeader(
      "文件翻译",
      "图片 OCR 翻译已支持，文档翻译功能尚未接入。"
    ),
    h(
      "div",
      { class: "capability-grid" },
      imageOcrCard,
      documentCard
    ),
    h("p", {
      class: "page-note file-capability-note",
      text: "当前页面按能力分别说明：图片 OCR 翻译可在工作台使用；文档翻译仅保留能力说明，待后端提供接口后再开放上传与任务提交。",
    })
  );

  return {
    element: root,
    onShow: () => {},
    onHide: () => {},
  };
}
