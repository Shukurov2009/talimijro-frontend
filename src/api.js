const runtimeConfig =
  typeof window !== "undefined" ? window.__TALIMIJRO_CONFIG__ || {} : {};
const API_BASE = (
  runtimeConfig.apiUrl ||
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

const TOKEN_KEY = "talimijro.tokens";

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readTokens() {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

let tokens = readTokens();
let refreshPromise = null;
const authLostListeners = new Set();

export function onAuthLost(listener) {
  authLostListeners.add(listener);
  return () => authLostListeners.delete(listener);
}

function emitAuthLost() {
  authLostListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      /* ignore listener errors */
    }
  });
}

export function getAccessToken() {
  return tokens?.access_token || null;
}

export function getRefreshToken() {
  return tokens?.refresh_token || null;
}

/** The Android background worker has its own independently rotating token. */
export function getNativeRefreshToken() {
  return tokens?.native_refresh_token || null;
}

export function setTokens(next) {
  const previous = tokens;
  tokens = next
    ? {
        access_token: next.access_token,
        refresh_token: next.refresh_token,
        native_refresh_token:
          next.native_refresh_token || previous?.native_refresh_token || null,
      }
    : null;
  try {
    if (tokens) localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage may be unavailable */
  }
}

export function clearTokens() {
  setTokens(null);
}

export function buildQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null && item !== "") {
          search.append(key, item);
        }
      });
      return;
    }
    search.append(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function parseError(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const error = payload?.error;
  let message = error?.message || response.statusText || "So‘rov bajarilmadi";
  if (Array.isArray(error?.details) && error.details.length) {
    const extra = error.details
      .map((item) => item?.message)
      .filter(Boolean)
      .join("; ");
    if (extra) message = `${message}: ${extra}`;
  }
  return new ApiError(
    response.status,
    error?.code || "http_error",
    message,
    error?.details,
  );
}

async function performRefresh() {
  if (!tokens?.refresh_token) return false;
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh_token: tokens.refresh_token }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    setTokens(data);
    // Refresh the native worker's access token, but never overwrite its own
    // rotating refresh token with the browser's.
    if (typeof window !== "undefined" && window.TalimijroNative?.setToken) {
      try {
        window.TalimijroNative.setToken(data.access_token || "");
      } catch {
        /* ignore */
      }
    }
    return true;
  } catch {
    return false;
  }
}

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function api(path, options = {}) {
  const {
    method = "GET",
    body,
    form,
    auth = true,
    retry = true,
    signal,
  } = options;

  const headers = { Accept: "application/json" };
  if (auth && tokens?.access_token) {
    headers.Authorization = `Bearer ${tokens.access_token}`;
  }

  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: payload,
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError(0, "network_error", "Serverga ulanib bo‘lmadi. Internet yoki API manzilini tekshiring.");
  }

  if (response.status === 401 && auth && retry && tokens?.refresh_token) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return api(path, { method, body, form, auth, retry: false, signal });
    }
    clearTokens();
    emitAuthLost();
    throw new ApiError(401, "session_expired", "Sessiya muddati tugadi. Qayta kiring.");
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return null;

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return response.json();
  return response.text();
}

export async function apiBlob(path) {
  let response = await fetch(`${API_BASE}${path}`, {
    headers: tokens?.access_token
      ? { Authorization: `Bearer ${tokens.access_token}` }
      : {},
  });

  if (response.status === 401 && (await refreshAccessToken())) {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
  }
  if (!response.ok) throw await parseError(response);
  return response.blob();
}

export async function downloadFile(fileId, filename) {
  // Inside the Android shell a blob: download is a no-op, so hand the file to
  // the native DownloadManager (it adds the auth header itself).
  const native = typeof window !== "undefined" ? window.TalimijroNative : null;
  if (native?.saveFile) {
    native.saveFile(
      `${API_BASE}/files/${fileId}/content`,
      tokens?.access_token || "",
      filename || "fayl",
    );
    return;
  }

  let response = await fetch(`${API_BASE}/files/${fileId}/content`, {
    headers: tokens?.access_token
      ? { Authorization: `Bearer ${tokens.access_token}` }
      : {},
  });

  if (response.status === 401 && (await refreshAccessToken())) {
    response = await fetch(`${API_BASE}/files/${fileId}/content`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
  }
  if (!response.ok) throw await parseError(response);

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "fayl";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Open a file without downloading it first: images and PDFs render in a new
 * tab, Office files fall back to the browser's download.
 */
export async function openFile(fileId, filename) {
  const url = `${API_BASE}/files/${fileId}/content`;

  const native = typeof window !== "undefined" ? window.TalimijroNative : null;
  if (native?.openUrl) {
    native.openUrl(`${url}?inline=1&access_token=${encodeURIComponent(tokens?.access_token || "")}`);
    return;
  }

  let response = await fetch(url, {
    headers: tokens?.access_token
      ? { Authorization: `Bearer ${tokens.access_token}` }
      : {},
  });
  if (response.status === 401 && (await refreshAccessToken())) {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${tokens?.access_token || ""}` },
    });
  }
  if (!response.ok) throw await parseError(response);

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const opened = window.open(objectUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename || "fayl";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export { API_BASE };
