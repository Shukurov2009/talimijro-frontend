import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api } from "./api";
import { useAuth } from "./auth";
import { announce, playChime, unlockAudio } from "./sound";
import { Icon } from "./components/Icon.jsx";

const NotificationContext = createContext(null);
const SOUND_KEY = "talimijro.sound";

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [soundEnabled, setSoundEnabledState] = useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) !== "off";
    } catch {
      return true;
    }
  });

  const seenRef = useRef(new Set());
  const firstPollRef = useRef(true);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const setSoundEnabled = useCallback((value) => {
    setSoundEnabledState(value);
    try {
      localStorage.setItem(SOUND_KEY, value ? "on" : "off");
    } catch {
      /* ignore */
    }
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((list) => list.filter((item) => item.id !== id));
  }, []);

  const poll = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api("/notifications?unread_only=true&page_size=50");
      setUnread(data.total);
      if (firstPollRef.current) {
        data.items.forEach((item) => seenRef.current.add(item.id));
        firstPollRef.current = false;
        return;
      }
      const fresh = data.items.filter((item) => !seenRef.current.has(item.id));
      if (!fresh.length) return;

      fresh.forEach((item) => {
        seenRef.current.add(item.id);
        if (!soundRef.current) return;
        if (item.type === "task_reminder") {
          announce("", `${item.title}. ${item.body || ""}`);
        } else {
          playChime();
        }
      });

      setToasts((list) =>
        [...fresh.map((item) => ({ ...item })), ...list].slice(0, 5),
      );
      setVersion((value) => value + 1);

      fresh.forEach((item) => {
        setTimeout(() => {
          setToasts((list) => list.filter((entry) => entry.id !== item.id));
        }, 12000);
      });
    } catch {
      /* polling errors stay silent; the API client handles auth loss */
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      seenRef.current = new Set();
      firstPollRef.current = true;
      setToasts([]);
      return undefined;
    }
    firstPollRef.current = true;
    poll();
    const timer = setInterval(poll, 10000);
    return () => clearInterval(timer);
  }, [user, poll]);

  const markRead = useCallback(async (notification) => {
    if (notification.is_read) return;
    try {
      await api(`/notifications/${notification.id}/read`, { method: "POST" });
      setUnread((value) => Math.max(0, value - 1));
      setToasts((list) => list.filter((item) => item.id !== notification.id));
      setVersion((value) => value + 1);
    } catch {
      /* ignore */
    }
  }, []);

  const markAllRead = useCallback(async () => {
    await api("/notifications/read-all", { method: "POST" });
    setUnread(0);
    setToasts([]);
    setVersion((value) => value + 1);
  }, []);

  const removeNotification = useCallback(async (notification) => {
    await api(`/notifications/${notification.id}`, { method: "DELETE" });
    if (!notification.is_read) setUnread((value) => Math.max(0, value - 1));
    setToasts((list) => list.filter((item) => item.id !== notification.id));
    setVersion((value) => value + 1);
  }, []);

  const testSound = useCallback(() => {
    unlockAudio();
    announce(
      "Eslatma",
      "Ovozli bildirishnoma ishlayapti. Topshiriq vaqti kelganda shunday eshitiladi.",
    );
  }, []);

  const value = useMemo(
    () => ({
      unread,
      version,
      toasts,
      soundEnabled,
      setSoundEnabled,
      poll,
      markRead,
      markAllRead,
      removeNotification,
      dismissToast,
      testSound,
    }),
    [
      unread,
      version,
      toasts,
      soundEnabled,
      setSoundEnabled,
      poll,
      markRead,
      markAllRead,
      removeNotification,
      dismissToast,
      testSound,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications NotificationProvider ichida ishlatilishi kerak");
  }
  return context;
}

export function NotificationToasts() {
  const { toasts, dismissToast } = useNotifications();
  if (!toasts.length) return null;

  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((item) => (
        <div className="toast" key={item.id} role="status">
          <div className={`toasticon ${item.type === "task_reminder" ? "reminder" : ""}`}>
            <Icon name={item.type === "task_reminder" ? "bellRing" : "bell"} size={18} />
          </div>
          <button
            type="button"
            className="toastbody"
            onClick={() => {
              window.location.hash = "notifications";
              dismissToast(item.id);
            }}
          >
            <strong>{item.title}</strong>
            {item.body && <span>{item.body}</span>}
            <small>
              {item.type === "task_reminder" ? "Ovozli eslatma" : "Yangi bildirishnoma"}
            </small>
          </button>
          <button
            type="button"
            className="toastclose"
            aria-label="Bildirishnomani yopish"
            onClick={() => dismissToast(item.id)}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
