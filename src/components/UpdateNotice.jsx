import React, { useEffect, useState } from "react";
import { Icon } from "./Icon.jsx";
import {
  checkNativeUpdate,
  compareVersions,
  nativeBridge,
  nativeUaVersion,
  nativeVersion,
} from "../native.js";

const VERSION_URL = `${import.meta.env.BASE_URL || "/"}app/version.json`;
const APK_URL = `${import.meta.env.BASE_URL || "/"}app/Talimijro.apk`;

/**
 * Shown inside the Android shell when app/version.json is newer than the
 * installed build. Version 1.2+ updates itself through the native bridge;
 * older shells get a download link (their last manual update).
 */
export default function UpdateNotice() {
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState("");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const local = nativeVersion()?.versionName || nativeUaVersion();
    if (!local) return undefined;
    let alive = true;
    fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!alive || !data || !data.versionName) return;
        if (compareVersions(data.versionName, local) > 0) setInfo(data);
      })
      .catch(() => {
        /* offline: the native check runs on the next launch */
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!info || hidden) return null;

  function update() {
    if (checkNativeUpdate()) return;
    const bridge = nativeBridge();
    if (bridge && typeof bridge.openUrl === "function") {
      // Shell 1.1: download in the system browser, then tap the file.
      bridge.openUrl(info.apkUrl || APK_URL);
      setMessage("Brauzerda yuklab oling, so'ng faylni bosib o'rnating.");
      return;
    }
    window.open(info.apkUrl || APK_URL, "_blank", "noopener");
  }

  return (
    <div className="updatenotice" role="alert">
      <span className="updatenotice-icon">
        <Icon name="download" size={18} />
      </span>
      <div className="updatenotice-text">
        <b>Yangi versiya {info.versionName} mavjud</b>
        <p>
          {info.notes || "Yangilanishni o'rnatib, ilovadan foydalanishda davom eting."}
        </p>
        {message && <small>{message}</small>}
      </div>
      <div className="updatenotice-actions">
        <button type="button" className="primary" onClick={update}>
          Yangilash
        </button>
        <button
          type="button"
          className="iconbtn"
          aria-label="Yopish"
          onClick={() => setHidden(true)}
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}
