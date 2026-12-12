export const STATUS_META = {
  new: { label: "Yangi", tone: "new" },
  in_progress: { label: "Jarayonda", tone: "progress" },
  submitted: { label: "Tasdiqlashda", tone: "submitted" },
  approved: { label: "Bajarildi", tone: "approved" },
  rework: { label: "Qayta ishlash", tone: "rework" },
  cancelled: { label: "Bekor qilingan", tone: "cancelled" },
};

export const PRIORITY_META = {
  urgent: { label: "Shoshilinch", tone: "urgent" },
  current: { label: "Joriy", tone: "current" },
  monitored: { label: "Nazoratda", tone: "monitored" },
};

// Traffic light for the report submitted against the deadline.
export const REPORT_STATE_META = {
  green: { label: "Vaqtida bajarilgan", tone: "green", icon: "check" },
  yellow: { label: "Kechikib bajarilgan", tone: "yellow", icon: "clock" },
  red: { label: "Bajarilmagan", tone: "red", icon: "alert" },
  pending: { label: "Kutilmoqda", tone: "muted", icon: "clock" },
};

export const PROFILE_FIELD_LABELS = {
  full_name: "F.I.Sh",
  phone: "Telefon",
  position: "Lavozim",
  birth_date: "Tug‘ilgan sana",
  telegram_username: "Telegram username",
};

export const ROLE_META = {
  superadmin: {
    label: "Platforma administratori",
    tone: "superadmin",
    level: "system",
  },
  admin: { label: "Maktab rahbari", tone: "admin", level: "school" },
  manager: { label: "Yo‘nalish mas’uli", tone: "manager", level: "school" },
  executor: { label: "Ijrochi", tone: "executor", level: "school" },
  district_advisor: {
    label: "Tuman maslahatchisi",
    tone: "superadmin",
    level: "district",
  },
  district_coordinator: {
    label: "Tuman yo‘nalish koordinatori",
    tone: "admin",
    level: "district",
  },
  district_leader: {
    label: "Tuman kelajak lideri",
    tone: "manager",
    level: "district",
  },
  school_advisor: {
    label: "Maktab maslahatchisi",
    tone: "admin",
    level: "school",
  },
  school_coordinator: {
    label: "Maktab yo‘nalish koordinatori",
    tone: "manager",
    level: "school",
  },
  school_leader: {
    label: "Maktab kelajak lideri",
    tone: "executor",
    level: "school",
  },
};

// Only these roles may give tasks.
const TASK_CREATOR_ROLES = new Set([
  "superadmin",
  "admin",
  "manager",
  "district_advisor",
  "district_coordinator",
  "district_leader",
  "school_advisor",
]);

// Roles that may create at least one type of subordinate account.
const ACCOUNT_MANAGER_ROLES = new Set([
  "superadmin",
  "admin",
  "district_advisor",
  "district_coordinator",
  "district_leader",
  "school_advisor",
]);

// Roles each actor is allowed to create, mirroring the backend delegation.
export function creatableRoles(role) {
  switch (role) {
    case "superadmin":
      return [
        "superadmin",
        "district_advisor",
        "district_coordinator",
        "district_leader",
        "school_advisor",
        "school_coordinator",
        "school_leader",
      ];
    case "admin":
      return [
        "district_advisor",
        "district_coordinator",
        "district_leader",
        "school_advisor",
        "school_coordinator",
        "school_leader",
      ];
    case "district_advisor":
      return ["school_advisor"];
    case "district_coordinator":
      return ["school_coordinator"];
    case "district_leader":
      return ["school_leader"];
    case "school_advisor":
      return ["school_coordinator", "school_leader"];
    default:
      return [];
  }
}


// Roles allowed to open the reports page.
const REPORT_ROLES = new Set([
  "superadmin",
  "admin",
  "manager",
  "district_advisor",
  "district_coordinator",
  "district_leader",
  "school_advisor",
]);

// Static direction catalog (keys match the backend `app/core/catalog.py`).
export const DIRECTION_META = {
  ekologiya: "Ekologiya",
  it: "IT va sun'iy intellekt",
  sport: "Sport",
  media: "Media",
  ijtimoiy: "Ijtimoiy tashabbus",
  talim: "Ta'lim",
  madaniyat: "Madaniyat",
};

export const DIRECTION_ORDER = Object.keys(DIRECTION_META);

export function directionLabel(value) {
  return DIRECTION_META[value] || value || "";
}

// Order used when grouping assignees by role in the task form.
export const ASSIGNEE_ROLE_ORDER = [
  "district_advisor",
  "district_coordinator",
  "district_leader",
  "school_advisor",
  "school_coordinator",
  "school_leader",
  "admin",
  "manager",
  "executor",
];

export const DISTRICT_ROLE_VALUES = [
  "district_advisor",
  "district_coordinator",
  "district_leader",
];

export const SCHOOL_ROLE_VALUES = [
  "school_advisor",
  "school_coordinator",
  "school_leader",
];

export function roleNeedsDirection(role) {
  return role === "district_coordinator" || role === "school_coordinator";
}

export function roleNeedsSchool(role) {
  return SCHOOL_ROLE_VALUES.includes(role);
}

export function isDistrictRole(role) {
  return DISTRICT_ROLE_VALUES.includes(role);
}

export const CATEGORY_META = {
  order: "Buyruq",
  protocol: "Bayonnoma",
  act: "Dalolatnoma",
  scenario: "Tadbir ssenariysi",
  council: "Kengash hujjati",
  report: "Hisobot shakli",
  other: "Boshqa",
};

export const PLAN_STATUS_META = {
  draft: "Qoralama",
  active: "Faol",
  completed: "Yakunlangan",
  archived: "Arxivlangan",
};

export const MONTH_NAMES = [
  "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun",
  "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr",
];

export const MONTH_SHORT = [
  "yan", "fev", "mar", "apr", "may", "iyn",
  "iyl", "avg", "sen", "okt", "noy", "dek",
];

function pad2(value) {
  return String(value).padStart(2, "0");
}

export function statusMeta(value) {
  return STATUS_META[value] || { label: value || "—", tone: "cancelled" };
}

export function priorityMeta(value) {
  return PRIORITY_META[value] || { label: value || "—", tone: "current" };
}

export function reportStateMeta(value) {
  return (
    REPORT_STATE_META[value] || { label: "Kutilmoqda", tone: "muted", icon: "clock" }
  );
}

export function profileFieldLabel(value) {
  return PROFILE_FIELD_LABELS[value] || value;
}

export function roleLabel(value) {
  return ROLE_META[value]?.label || value || "—";
}

export function initials(name) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function formatDate(value) {
  if (!value) return "—";
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${pad2(date.getDate())} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${pad2(date.getDate())} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}, ${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}`;
}

export function formatRelative(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "Hozir";
  if (minutes < 60) return `${minutes} daqiqa oldin`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} kun oldin`;
  return formatDateTime(value);
}

export function toDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

export function toDateTimeInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export function fromDateTimeInput(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function dueTone(task) {
  if (!task) return "muted";
  if (task.status === "approved" || task.status === "cancelled") return "muted";
  const deadline = task.due_at
    ? new Date(task.due_at)
    : task.due_date
      ? new Date(`${task.due_date}T18:59:00`)
      : null;
  if (!deadline || Number.isNaN(deadline.getTime())) return "muted";
  if (task.is_overdue || deadline < new Date()) return "danger";
  const diff = deadline.getTime() - Date.now();
  if (diff <= 24 * 3600 * 1000) return "warn";
  return "muted";
}

export function deadlineText(task) {
  if (!task) return "—";
  if (task.due_at) return formatDateTime(task.due_at);
  return formatDate(task.due_date);
}

export function canManage(role) {
  return TASK_CREATOR_ROLES.has(role);
}

export function canCreateAccounts(role) {
  return ACCOUNT_MANAGER_ROLES.has(role);
}

export function canEditOrganization(role) {
  return role === "superadmin" || role === "admin";
}

export function isAdmin(role) {
  return ACCOUNT_MANAGER_ROLES.has(role);
}

export function canViewReports(role) {
  return REPORT_ROLES.has(role);
}

export function isStaff(role) {
  return Boolean(role) && role !== "executor";
}

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

export const NOTIFICATION_META = {
  task_assigned: { label: "Yangi topshiriq", icon: "tasks", tone: "info" },
  task_due_soon: { label: "Muddat yaqin", icon: "clock", tone: "warn" },
  task_overdue: { label: "Muddati o‘tgan", icon: "alert", tone: "danger" },
  task_reminder: { label: "Ovozli eslatma", icon: "bellRing", tone: "remind" },
  task_submitted: { label: "Tasdiqlashga yuborilgan", icon: "send", tone: "info" },
  task_approved: { label: "Tasdiqlangan", icon: "check", tone: "approved" },
  task_rework: { label: "Qayta ishlash", icon: "refresh", tone: "danger" },
  task_comment: { label: "Yangi izoh", icon: "mail", tone: "info" },
  document_ready: { label: "Hujjat tayyor", icon: "docs", tone: "info" },
  system: { label: "Tizim", icon: "info", tone: "muted" },
};

export function notificationMeta(type) {
  return NOTIFICATION_META[type] || NOTIFICATION_META.system;
}

/** Store the task id and switch to the tasks page; TasksPage opens the detail. */
export function openTaskPage(taskId) {
  window.dispatchEvent(new CustomEvent("talimijro:opentask", { detail: taskId }));
  if (window.location.hash !== "#tasks") {
    try {
      sessionStorage.setItem("talimijro.openTask", taskId);
    } catch {
      /* ignore */
    }
    window.location.hash = "tasks";
  }
}
