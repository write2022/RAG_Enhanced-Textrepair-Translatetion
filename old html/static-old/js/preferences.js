import { CONFIG, DEFAULT_TARGET_LANG } from "./config.js";

const STORAGE_KEY = "linguadesk.defaultTargetLang";

export function getDefaultTargetLang() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (CONFIG.targetLanguages.some((lang) => lang.value === stored)) {
      return stored;
    }
  } catch (error) {
    console.warn("无法读取本地偏好:", error);
  }

  return DEFAULT_TARGET_LANG;
}

export function setDefaultTargetLang(value) {
  if (!CONFIG.targetLanguages.some((lang) => lang.value === value)) {
    return false;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch (error) {
    console.warn("无法保存本地偏好:", error);
    return false;
  }

  window.dispatchEvent(
    new CustomEvent("preferences:changed", {
      detail: { defaultTargetLang: value },
    })
  );

  return true;
}
