import { CONFIG } from "../config.js";
import {
  getDefaultTargetLang,
  setDefaultTargetLang,
} from "../preferences.js";
import { h } from "../utils.js";
import {
  pageHeader,
  showToast,
  badge,
} from "../ui.js";

export function createSettingsPage() {
  const defaultLangSelect = h(
    "select",
    { class: "select", id: "settings-default-target" },
    CONFIG.targetLanguages.map((lang) =>
      h("option", { value: lang.value, text: lang.label })
    )
  );
  defaultLangSelect.value = getDefaultTargetLang();

  const root = h(
    "section",
    { class: "page settings-page" },
    pageHeader(
      "设置",
      "当前版本的前端本地偏好与服务配置展示。"
    ),
    h(
      "section",
      { class: "panel settings-section" },
      h(
        "div",
        { class: "panel-header" },
        h("h2", { text: "本地偏好" }),
        h("span", { class: "panel-meta", text: "仅保存在当前浏览器" })
      ),
      h(
        "div",
        { class: "settings-body" },
        h(
          "label",
          { class: "field settings-field" },
          h("span", { class: "field-label", text: "默认目标语言" }),
          defaultLangSelect,
          h("span", {
            class: "field-hint",
            text: "用于翻译工作台的默认目标语言；不会修改服务端配置。",
          })
        ),
        h(
          "p",
          { class: "page-note" },
          "设置变更会触发浏览器本地存储写入；图片任务和文本任务提交仍会以工作台当前选择的语言为准。"
        )
      )
    ),
    h(
      "section",
      { class: "panel settings-section" },
      h(
        "div",
        { class: "panel-header" },
        h("h2", { text: "服务端点" }),
        h("span", { class: "panel-meta", text: "只读配置" })
      ),
      h(
        "div",
        { class: "settings-body" },
        h(
          "dl",
          { class: "kv-grid settings-kv" },
          h("dt", { text: "Java Gateway" }),
          h("dd", { class: "mono", text: CONFIG.javaBase }),
          h("dt", { text: "Flask API" }),
          h("dd", { class: "mono", text: CONFIG.flaskBase }),
          h("dt", { text: "轮询间隔" }),
          h("dd", { text: `${CONFIG.pollInterval} ms` })
        ),
        h(
          "p",
          { class: "page-note" },
          "端点由前端配置提供，本页只读；当前没有服务端配置修改接口。"
        )
      )
    ),
    h(
      "section",
      { class: "panel settings-section" },
      h(
        "div",
        { class: "panel-header" },
        h("h2", { text: "界面与账户" }),
        h("span", { class: "panel-meta", text: "待接入" })
      ),
      h(
        "div",
        { class: "settings-body" },
        h(
          "div",
          { class: "settings-row" },
          h("div", {}, h("strong", { text: "界面语言" }), h("p", { class: "field-hint", text: "当前界面为中文（简体）。" })),
          badge("中文（简体）", "neutral")
        ),
        h(
          "div",
          { class: "settings-row" },
          h("div", {}, h("strong", { text: "账户与团队" }), h("p", { class: "field-hint", text: "登录、团队、角色和服务端偏好接口尚未接入。" })),
          badge("待接入", "neutral")
        )
      )
    )
  );

  defaultLangSelect.addEventListener("change", () => {
    const ok = setDefaultTargetLang(defaultLangSelect.value);

    if (ok) {
      showToast("默认目标语言已保存到本地偏好", "success");
    } else {
      showToast("无法保存本地偏好，请检查浏览器存储权限", "error");
    }
  });

  return {
    element: root,
    onShow: () => {
      defaultLangSelect.value = getDefaultTargetLang();
    },
    onHide: () => {},
  };
}
