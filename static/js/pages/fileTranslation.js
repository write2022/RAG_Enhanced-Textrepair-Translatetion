import { h } from "../utils.js";
import { icon, pageHeader, emptyState, badge } from "../ui.js";

export function createFileTranslationPage() {
  const root = h(
    "section",
    { class: "page file-page" },
    pageHeader(
      "文件翻译",
      "面向文档的批量翻译工作区。"
    ),
    h(
      "div",
      { class: "panel file-placeholder" },
      emptyState({
        iconName: "files",
        title: "文档翻译接口尚未接入",
        description:
          "当前后端已支持图片 OCR 翻译（工作台中的图片模式），但还没有 PDF、Word、Excel、PPT 或 TXT 文档翻译接口。此处仅保留页面入口，不会伪造上传或处理结果。",
        actions: [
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
          ),
        ],
      }),
      h(
        "div",
        { class: "upcoming-formats" },
        h("h2", { text: "待接入的文档类型" }),
        h(
          "div",
          { class: "format-list" },
          ["PDF", "DOCX", "XLSX", "PPTX", "TXT"].map((format) =>
            h(
              "span",
              { class: "format-chip" },
              format,
              badge("待接入", "neutral")
            )
          )
        )
      )
    )
  );

  return {
    element: root,
    onShow: () => {},
    onHide: () => {},
  };
}
