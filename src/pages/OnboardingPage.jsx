import React, { useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Icon } from "../components/Icon.jsx";
import { Badge, Field, Spinner } from "../components/ui.jsx";
import { profileFieldLabel, roleLabel } from "../utils.js";

const EMPTY = {
  full_name: "",
  phone: "",
  position: "",
  birth_date: "",
  telegram_username: "",
};

export default function OnboardingPage() {
  const { user, setUser, logout } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    phone: user?.phone || "",
    position: user?.position || "",
    birth_date: user?.birth_date || "",
    telegram_username: user?.telegram_username || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const missing = useMemo(() => {
    const fields = [];
    if (!form.full_name.trim()) fields.push("full_name");
    if (!form.phone.trim()) fields.push("phone");
    if (!form.position.trim()) fields.push("position");
    if (!form.birth_date) fields.push("birth_date");
    return fields;
  }, [form]);

  async function submit(event) {
    event.preventDefault();
    if (missing.length) {
      setError("Iltimos, barcha majburiy maydonlarni to‘ldiring.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = await api("/auth/me", {
        method: "PATCH",
        body: {
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          position: form.position.trim(),
          birth_date: form.birth_date,
          telegram_username: form.telegram_username.trim() || null,
        },
      });
      setUser(updated);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="onboarding">
      <div className="onboardingcard">
        <div className="onboardingbrand">
          <div className="brandmark">T</div>
          <div>
            <b>Ta’limIjro</b>
            <span>Profilni to‘ldirish</span>
          </div>
        </div>

        <div className="onboardingintro">
          <h1>Xush kelibsiz, {user?.full_name || "xodim"}!</h1>
          <p>
            Tizimdan foydalanishni boshlash uchun shaxsiy ma’lumotlaringizni
            to‘ldiring. Bu ma’lumotlar faqat sizga va yuqori rahbarlarga ko‘rinadi.
          </p>
          <Badge tone="violet">{roleLabel(user?.role)}</Badge>
        </div>

        {missing.length > 0 && (
          <div className="profilenote warn">
            <Icon name="alert" size={15} />
            <span>
              Yetishmayotgan maydonlar: {missing.map(profileFieldLabel).join(", ")}.
            </span>
          </div>
        )}

        <form className="formgrid onboardingform" onSubmit={submit}>
          <Field label="F.I.Sh" htmlFor="onb-name" className="span2">
            <input
              id="onb-name"
              value={form.full_name}
              onChange={(event) => setForm({ ...form, full_name: event.target.value })}
              placeholder="Familiya Ism Sharif"
              required
              autoFocus
            />
          </Field>
          <Field label="Telefon" htmlFor="onb-phone">
            <input
              id="onb-phone"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="+998 90 123 45 67"
              required
            />
          </Field>
          <Field label="Lavozim" htmlFor="onb-position">
            <input
              id="onb-position"
              value={form.position}
              onChange={(event) => setForm({ ...form, position: event.target.value })}
              placeholder="Matematika o‘qituvchisi"
              required
            />
          </Field>
          <Field label="Tug‘ilgan sana" htmlFor="onb-birth">
            <input
              id="onb-birth"
              type="date"
              value={form.birth_date}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setForm({ ...form, birth_date: event.target.value })}
              required
            />
          </Field>
          <Field label="Telegram username" htmlFor="onb-telegram">
            <input
              id="onb-telegram"
              value={form.telegram_username}
              onChange={(event) =>
                setForm({ ...form, telegram_username: event.target.value })
              }
              placeholder="@username"
            />
          </Field>

          {error && (
            <div className="formerror span2" role="alert">
              <Icon name="alert" size={15} /> {error}
            </div>
          )}

          <div className="onboardingactions span2">
            <button
              type="button"
              className="ghostbtn"
              onClick={handleLogout}
              disabled={loggingOut || saving}
            >
              {loggingOut ? <Spinner size={14} /> : <Icon name="logout" size={14} />}
              Chiqish
            </button>
            <button type="submit" className="primary" disabled={saving}>
              {saving ? <Spinner size={15} /> : <Icon name="save" size={15} />}
              Saqlash va davom etish
            </button>
          </div>
        </form>

        <p className="muted smallnote">
          <Icon name="shield" size={13} /> Telefon, tug‘ilgan sana va Telegram
          ma’lumotlari faqat rahbarlar va sizning o‘zingizga ko‘rinadi.
        </p>
      </div>
    </div>
  );
}
