import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  api,
  clearTokens,
  getAccessToken,
  getNativeRefreshToken,
  getRefreshToken,
  onAuthLost,
  setTokens,
} from "./api";
import { unlockAudio } from "./sound";
import { syncNativeSession } from "./native";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!getAccessToken()) {
        setBooting(false);
        return;
      }
      try {
        const profile = await api("/auth/me");
        if (alive) {
          setUser(profile);
          syncNativeSession(getAccessToken());
        }
      } catch {
        clearTokens();
        syncNativeSession(null);
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () =>
      onAuthLost(() => {
        setUser(null);
        setBooting(false);
      }),
    [],
  );

  const login = useCallback(async (email, password) => {
    unlockAudio();
    const data = await api("/auth/login", {
      method: "POST",
      auth: false,
      body: { email: email.trim(), password },
    });
    setTokens(data);
    setUser(data.user);
    syncNativeSession(
      data.access_token || getAccessToken(),
      data.native_refresh_token || getNativeRefreshToken(),
    );
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        await api("/auth/logout", {
          method: "POST",
          auth: false,
          body: { refresh_token: refreshToken },
        });
      } catch {
        /* token may already be expired */
      }
    }
    clearTokens();
    syncNativeSession(null);
    setUser(null);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const refreshUser = useCallback(async () => {
    const profile = await api("/auth/me");
    setUser(profile);
    return profile;
  }, []);

  const value = useMemo(
    () => ({ user, booting, login, logout, refreshUser, setUser }),
    [user, booting, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth AuthProvider ichida ishlatilishi kerak");
  return context;
}
