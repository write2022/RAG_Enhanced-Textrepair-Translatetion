export const SERVICE_STATUS_META = Object.freeze({
  online: { label: "在线", tone: "success" },
  offline: { label: "离线", tone: "danger" },
  degraded: { label: "异常", tone: "warning" },
  unknown: { label: "未检测", tone: "neutral" },
  not_connected: { label: "未接入", tone: "neutral" },
});

const services = {
  java: {
    key: "java",
    label: "Java Gateway",
    status: "unknown",
    detail: "尚未发起 Java 接口请求",
    updatedAt: null,
  },
  flask: {
    key: "flask",
    label: "Flask API",
    status: "unknown",
    detail: "尚未发起 Flask 接口请求",
    updatedAt: null,
  },
  rabbitmq: {
    key: "rabbitmq",
    label: "RabbitMQ",
    status: "not_connected",
    detail: "后端未提供队列监控接口，前端不推测队列状态",
    updatedAt: null,
  },
  redis: {
    key: "redis",
    label: "Redis",
    status: "not_connected",
    detail: "后端未提供缓存监控接口，前端不推测缓存状态",
    updatedAt: null,
  },
  postgres: {
    key: "postgres",
    label: "PostgreSQL",
    status: "not_connected",
    detail: "后端未提供数据库监控接口，前端不推测数据库状态",
    updatedAt: null,
  },
};

const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    try {
      listener();
    } catch (error) {
      console.error("健康状态订阅回调失败:", error);
    }
  }
}

export function setServiceStatus(name, status, detail) {
  const current = services[name];

  if (!current) {
    return;
  }

  services[name] = {
    ...current,
    status,
    detail: detail || SERVICE_STATUS_META[status]?.label || "",
    updatedAt: new Date().toISOString(),
  };

  emit();
}

export function getService(name) {
  return services[name] ? { ...services[name] } : null;
}

export function getServices() {
  return Object.fromEntries(
    Object.entries(services).map(([key, value]) => [key, { ...value }])
  );
}

export function subscribeServices(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
