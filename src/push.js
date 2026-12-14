/**
 * Web Push helpers.
 *
 * The service worker receives pushes and shows them in the system tray, so
 * deadline reminders arrive even when the app is closed. The Android APK does
 * not expose the Push API in a WebView, so it polls notifications natively and
 * this module reports "unsupported" there.
 */
import { api } from "./api";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function pushPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function enablePush() {
  if (!pushSupported()) throw new Error("Bu qurilma brauzer bildirishnomalarini qo‘llab-quvvatlamaydi.");

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Bildirishnomalarga ruxsat berilmadi. Brauzer sozlamalaridan ruxsat bering.",
    );
  }

  const { key, enabled } = await api("/push/public-key");
  if (!enabled || !key) {
    throw new Error("Serverda push xizmati sozlanmagan.");
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });
  }

  const payload = subscription.toJSON();
  await api("/push/subscribe", {
    method: "POST",
    body: {
      endpoint: payload.endpoint,
      p256dh: payload.keys?.p256dh || "",
      auth: payload.keys?.auth || "",
      platform: "web",
    },
  });
  return true;
}

export async function disablePush() {
  if (!pushSupported()) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  try {
    await api("/push/unsubscribe", {
      method: "POST",
      body: { endpoint: subscription.endpoint },
    });
  } catch {
    /* endpoint may already be gone */
  }
  await subscription.unsubscribe();
}
