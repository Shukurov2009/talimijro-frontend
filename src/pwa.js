/**
 * PWA helpers: install prompt handling and device detection.
 *
 * The full-screen install page is only offered on phones and tablets. On a
 * desktop browser we keep the normal "add to desktop" button instead.
 */

const DISMISS_KEY = "talimijro.installDismissed";

let deferredPrompt = null;
const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    try {
      listener(deferredPrompt);
    } catch {
      /* ignore */
    }
  }
}

export function initInstallPrompt() {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    try {
      localStorage.setItem("talimijro.installed", "1");
    } catch {
      /* ignore */
    }
    emit();
  });
}

export function onInstallAvailable(callback) {
  listeners.add(callback);
  callback(deferredPrompt);
  return () => listeners.delete(callback);
}

export function canPromptInstall() {
  return Boolean(deferredPrompt);
}

export async function triggerInstall() {
  if (!deferredPrompt) return "unavailable";
  const prompt = deferredPrompt;
  prompt.prompt();
  const choice = await prompt.userChoice;
  if (choice?.outcome === "accepted") {
    try {
      localStorage.setItem("talimijro.installed", "1");
    } catch {
      /* ignore */
    }
  }
  deferredPrompt = null;
  emit();
  return choice?.outcome || "dismissed";
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  // The Android APK shell appends this marker to its user agent. Inside the
  // APK the install page must never be shown, just like a real PWA install.
  if (/TalimijroApp\//i.test(window.navigator.userAgent || "")) return true;
  const navigatorStandalone = window.navigator.standalone === true;
  return (
    navigatorStandalone ||
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.matchMedia?.("(display-mode: minimal-ui)").matches
  );
}

export function isMobileOrTablet() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Windows Phone|Kindle|Silk|PlayBook|BlackBerry/i.test(
    ua,
  );
  // iPadOS 13+ reports itself as a Mac; the touch points give it away.
  const iPadOs = /Macintosh/i.test(ua) && (window.navigator.maxTouchPoints || 0) > 1;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const narrow = window.innerWidth <= 1024;
  return mobileUa || iPadOs || (coarse && narrow);
}

export function isIos() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && (window.navigator.maxTouchPoints || 0) > 1)
  );
}

/**
 * Which report rule applies on this device.
 *
 * Phones and tablets submit "photo + written summary"; laptops and desktops
 * must additionally attach an Excel/Word/PDF (or PowerPoint) file.
 */
export function reportPlatform() {
  if (typeof window === "undefined") return "desktop";
  return isMobileOrTablet() ? "mobile" : "desktop";
}

export function wasInstallPageDismissed() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissInstallPage() {
  try {
    sessionStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function isInstalledBefore() {
  try {
    return localStorage.getItem("talimijro.installed") === "1";
  } catch {
    return false;
  }
}

export function shouldShowInstallPage() {
  return (
    isMobileOrTablet() &&
    !isStandalone() &&
    !isInstalledBefore() &&
    !wasInstallPageDismissed()
  );
}

export function registerServiceWorker() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;
  if (window.location.protocol === "file:") return;
  window.addEventListener("load", () => {
    const base = import.meta.env.BASE_URL || "/";
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
      /* PWA support is optional; ignore failures in private mode. */
    });
  });
}
