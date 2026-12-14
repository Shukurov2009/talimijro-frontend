import React, { useEffect, useState } from "react";
import { Icon } from "../components/Icon.jsx";
import {
  canPromptInstall,
  isIos,
  onInstallAvailable,
  triggerInstall,
} from "../pwa.js";

const APK_URL = `${import.meta.env.BASE_URL || "/"}app/Talimijro.apk`;

export default function InstallPage({ onDone }) {
  const [available, setAvailable] = useState(canPromptInstall());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => onInstallAvailable((prompt) => setAvailable(Boolean(prompt))), []);

  async function install() {
    setBusy(true);
    setMessage("");
    try {
      const outcome = await triggerInstall();
      if (outcome === "accepted") {
        onDone(true);
        return;
      }
      if (outcome === "unavailable") {
        setMessage(
          isIos()
            ? "Safari pastdagi «Ulashish» tugmasini bosib, «Bosh ekranga qo‘shish»ni tanlang."
            : "Brauzer menyusidan «Ilovani o‘rnatish» yoki «Bosh ekranga qo‘shish»ni tanlang.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="installpage">
      <div className="installpage-glow" aria-hidden="true" />
      <div className="installpage-card">
        <div className="installpage-mark">T</div>
        <span className="installpage-eyebrow">Ta’limIjro ilovasi</span>
        <h1>Telefoningizga o‘rnating</h1>
        <p className="installpage-lead">
          Ilova sifatida ochilsa, bildirishnomalar va hisobotlar tezroq ishlaydi,
          brauzer manzil satri esa ko‘rinmaydi.
        </p>

        <ul className="installpage-benefits">
          <li>
            <span>
              <Icon name="check" size={14} />
            </span>
            Bir bosishda ochish — bosh ekranda ikonka
          </li>
          <li>
            <span>
              <Icon name="bellRing" size={14} />
            </span>
            Muhim muddatlar bo‘yicha eslatmalar
          </li>
          <li>
            <span>
              <Icon name="shield" size={14} />
            </span>
            Xavfsiz va tez ishlash
          </li>
        </ul>

        {!isIos() && (
          <>
            <a
              className="primary installpage-install"
              href={APK_URL}
              download="Talimijro.apk"
              rel="noopener"
            >
              <Icon name="download" size={17} />
              APK faylni yuklab olish
            </a>
            <p className="installpage-hint">
              Yuklab olingan faylni oching va «O‘rnatish»ni tasdiqlang. Android
              «Noma’lum manbalardan o‘rnatish»ga ruxsat so‘rashi mumkin — ruxsat
              bering.
            </p>
          </>
        )}

        <button
          type="button"
          className="ghostbtn installpage-alt"
          onClick={install}
          disabled={busy}
        >
          {busy ? <span className="spinner" /> : <Icon name="download" size={15} />}
          {isIos() ? "Bosh ekranga qo‘shish" : "Brauzer orqali o‘rnatish"}
        </button>

        {!available && (
          <p className="installpage-hint">
            {isIos()
              ? "Safari’da pastdagi «Ulashish» → «Bosh ekranga qo‘shish» orqali o‘rnating."
              : "Agar brauzer o‘rnatishni taklif qilmasa, yuqoridagi APK fayldan foydalaning."}
          </p>
        )}
        {message && <p className="installpage-hint">{message}</p>}

        <button type="button" className="ghostbtn installpage-skip" onClick={() => onDone(false)}>
          Brauzerda davom etish
        </button>
      </div>
    </div>
  );
}
