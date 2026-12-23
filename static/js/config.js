const API_HOST = window.location.hostname;
const API_PROTOCOL = window.location.protocol;

export const CONFIG = Object.freeze({
  javaBase: `${API_PROTOCOL}//${API_HOST}:8081`,
  flaskBase: `${API_PROTOCOL}//${API_HOST}:5000`,
  pollInterval: 2000,
  longRunningPolls: 15,
  maxPolls: 60,
  requestTimeoutMs: 20000,
  targetLanguages: Object.freeze([
    { value: "zh", label: "中文（简体）" },
    { value: "en", label: "英文" },
  ]),
  sourceLanguages: Object.freeze([
    { value: "auto", label: "自动检测" },
    { value: "zh", label: "中文" },
    { value: "en", label: "英文" },
  ]),
});

export const DEFAULT_TARGET_LANG = "zh";

export function getTargetLanguageLabel(value) {
  const item = CONFIG.targetLanguages.find((lang) => lang.value === value);
  return item ? item.label : value || "—";
}

export function getSourceLanguageLabel(value) {
  const item = CONFIG.sourceLanguages.find((lang) => lang.value === value);
  return item ? item.label : value || "—";
}
