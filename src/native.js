/**
 * Bridge to the Android APK shell (see android/src/.../MainActivity.java).
 *
 * The WebView cannot receive Web Push and cannot save blob: URLs, so the shell
 * exposes a tiny JavaScript interface for the session token (used by the
 * background notification job) and for downloads.
 */
export function nativeBridge() {
  if (typeof window === "undefined") return null;
  return window.TalimijroNative || null;
}

export function isNativeApp() {
  return Boolean(nativeBridge());
}

/** Version reported by the APK bridge, e.g. `{versionName:"1.2.0", versionCode:3}`. */
export function nativeVersion() {
  const bridge = nativeBridge();
  if (!bridge || typeof bridge.getVersion !== "function") return null;
  try {
    const parsed = JSON.parse(bridge.getVersion());
    return parsed && parsed.versionName ? parsed : null;
  } catch {
    return null;
  }
}

/** The APK version from the user agent (works on shells older than 1.2). */
export function nativeUaVersion() {
  if (typeof navigator === "undefined") return null;
  const match = /TalimijroApp\/(\d+(?:\.\d+)*)/.exec(navigator.userAgent || "");
  return match ? match[1] : null;
}

/** Opens the native updater; returns false on shells without the bridge. */
export function checkNativeUpdate() {
  const bridge = nativeBridge();
  if (!bridge || typeof bridge.checkUpdate !== "function") return false;
  try {
    bridge.checkUpdate();
    return true;
  } catch {
    return false;
  }
}

export function compareVersions(left, right) {
  const a = String(left || "0").split(".").map((part) => parseInt(part, 10) || 0);
  const b = String(right || "0").split(".").map((part) => parseInt(part, 10) || 0);
  const size = Math.max(a.length, b.length);
  for (let index = 0; index < size; index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Keep the native notification worker's session in sync with the web session.
 * The worker needs both tokens: the access token expires after 12 hours and it
 * refreshes itself (rotating the refresh token) while the app stays closed.
 */
export function syncNativeSession(token, refreshToken) {
  const bridge = nativeBridge();
  if (!bridge) return;
  try {
    if (!token) {
      bridge.clearToken();
    } else if (typeof bridge.setSession === "function" && refreshToken) {
      bridge.setSession(token, refreshToken);
    } else {
      bridge.setToken(token);
    }
  } catch {
    /* older APK without the bridge */
  }
}
