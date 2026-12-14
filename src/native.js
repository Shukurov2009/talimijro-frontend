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
