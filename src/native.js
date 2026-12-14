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

/** Keep the native notification worker's token in sync with the web session. */
export function syncNativeSession(token) {
  const bridge = nativeBridge();
  if (!bridge) return;
  try {
    if (token) bridge.setToken(token);
    else bridge.clearToken();
  } catch {
    /* older APK without the bridge */
  }
}
