import React, { useEffect, useState } from "react";
import { api } from "../api";
import { useApi } from "../hooks.js";
import { useAuth } from "../auth";
import { useNotifications } from "../notifications.jsx";
import {
  currentSubscription,
  disablePush,
  enablePush,
  pushPermission,
  pushSupported,
} from "../push.js";
import { Icon } from "../components/Icon.jsx";
import { checkNativeUpdate, isNativeApp, nativeVersion } from "../native.js";
import {
  Avatar,
  Badge,
  ErrorState,
  Field,
  LoadingBlock,
  PageHeader,
  SectionCard,
  Spinner,
} from "../components/ui.jsx";
import {
  ROLE_META,
  canEditOrganization,
  profileFieldLabel,
  roleLabel,
  roleNeedsDirection,
  roleNeedsSchool,
} from "../utils.js";

const ORG_KIND = {
  school: "Maktab",
  center: "O‘quv markazi",
  council: "Kengash",
  other: "Boshqa",
};

const LOCALES = [
  { value: "uz-latin", label: "O‘zbek (lotin)" },
  { value: "uz-cyrillic", label: "O‘zbek (kirill)" },
  { value: "ru", label: "Rus tili" },
  { value: "en", label: "Ingliz tili" },
];

export default function SettingsPage({ user }) {
  const { refreshUser, setUser } = useAuth();
  const { soundEnabled, setSoundEnabled, testSound } = useNotifications();
  const canEditOrg = canEditOrganization(user.role);
  const needsDirection = roleNeedsDirection(user.role);
  const needsSchool = roleNeedsSchool(user.role);

  const [profile, setProfile] = useState({
    full_name: user.full_name || "",
    phone: user.phone || "",
    position: user.position || "",
    locale: user.locale || "uz-latin",
    direction: user.direction || "",
    school: user.school || "",
    birth_date: user.birth_date || "",
    telegram_username: user.telegram_username || "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileFlash, setProfileFlash] = useState("");

  const [passwords, setPasswords] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordFlash, setPasswordFlash] = useState("");

  const [org, setOrg] = useState(null);
  const [orgSaving, setOrgSaving] = useState(false);
  const [orgError, setOrgError] = useState("");
  const [orgFlash, setOrgFlash] = useState("");

  const [pushState, setPushState] = useState("checking");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const [versionMessage, setVersionMessage] = useState("");
  const appVersion = nativeVersion();

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!pushSupported()) {
        if (alive) setPushState("unsupported");
        return;
      }
      const subscription = await currentSubscription();
      const permission = pushPermission();
      if (!alive) return;
      if (subscription) setPushState("on");
      else if (permission === "denied") setPushState("blocked");
      else setPushState("off");
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function togglePush(next) {
    setPushBusy(true);
    setPushMessage("");
    try {
      if (next) {
        await enablePush();
        setPushState("on");
        setPushMessage("Bildirishnomalar yoqildi: ilova yopiq bo‘lsa ham eslatmalar keladi.");
      } else {
        await disablePush();
        setPushState("off");
        setPushMessage("Bildirishnomalar o‘chirildi.");
      }
    } catch (error) {
      setPushMessage(error.message || "Bildirishnomalarni o‘zgartirib bo‘lmadi.");
      if (pushPermission() === "denied") setPushState("blocked");
    } finally {
      setPushBusy(false);
    }
  }

  const organization = useApi("/organization");
  const catalog = useApi("/catalog");
  const directions = catalog.data?.directions || [];
  const schools = catalog.data?.schools || [];

  useEffect(() => {
    if (organization.data) {
      setOrg({
        name: organization.data.name || "",
        short_name: organization.data.short_name || "",
        kind: organization.data.kind || "school",
        region: organization.data.region || "",
        address: organization.data.address || "",
        contact_email: organization.data.contact_email || "",
        contact_phone: organization.data.contact_phone || "",
      });
    }
  }, [organization.data]);

  useEffect(() => {
    if (!profileFlash) return undefined;
    const timer = setTimeout(() => setProfileFlash(""), 4000);
    return () => clearTimeout(timer);
  }, [profileFlash]);

  useEffect(() => {
    if (!passwordFlash) return undefined;
    const timer = setTimeout(() => setPasswordFlash(""), 4000);
    return () => clearTimeout(timer);
  }, [passwordFlash]);

  useEffect(() => {
    if (!orgFlash) return undefined;
    const timer = setTimeout(() => setOrgFlash(""), 4000);
    return () => clearTimeout(timer);
  }, [orgFlash]);

  async function saveProfile(event) {
    event.preventDefault();
    if (profile.full_name.trim().length < 3) {
      setProfileError("F.I.Sh kamida 3 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    setProfileSaving(true);
    setProfileError("");
    try {
      const updated = await api("/auth/me", {
        method: "PATCH",
        body: {
          full_name: profile.full_name.trim(),
          phone: profile.phone.trim() || null,
          position: profile.position.trim() || null,
          locale: profile.locale,
          birth_date: profile.birth_date || null,
          telegram_username: profile.telegram_username.trim() || null,
          ...(needsDirection ? { direction: profile.direction || null } : {}),
          ...(needsSchool ? { school: profile.school || null } : {}),
        },
      });
      setUser(updated);
      setProfileFlash("Profil ma’lumotlari saqlandi.");
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileSaving(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    if (passwords.new_password.length < 6) {
      setPasswordError("Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    if (passwords.new_password !== passwords.confirm_password) {
      setPasswordError("Yangi parollar bir xil emas.");
      return;
    }
    setPasswordSaving(true);
    setPasswordError("");
    try {
      await api("/auth/me/password", {
        method: "POST",
        body: {
          current_password: passwords.current_password,
          new_password: passwords.new_password,
        },
      });
      setPasswords({ current_password: "", new_password: "", confirm_password: "" });
      setPasswordFlash("Parol muvaffaqiyatli yangilandi.");
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setPasswordSaving(false);
    }
  }

  async function saveOrganization(event) {
    event.preventDefault();
    if (!org) return;
    if (org.name.trim().length < 3) {
      setOrgError("Tashkilot nomi kamida 3 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    setOrgSaving(true);
    setOrgError("");
    try {
      const updated = await api("/organization", {
        method: "PATCH",
        body: {
          name: org.name.trim(),
          short_name: org.short_name.trim() || null,
          kind: org.kind,
          region: org.region.trim() || null,
          address: org.address.trim() || null,
          contact_email: org.contact_email.trim() || null,
          contact_phone: org.contact_phone.trim() || null,
        },
      });
      setOrg((value) => ({ ...value, ...updated }));
      setOrgFlash("Tashkilot ma’lumotlari saqlandi.");
      organization.reload();
    } catch (error) {
      setOrgError(error.message);
    } finally {
      setOrgSaving(false);
    }
  }

  async function reloadProfile() {
    try {
      await refreshUser();
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      <PageHeader
        title="Sozlamalar"
        subtitle="Profil, xavfsizlik, tashkilot ma’lumotlari va ovozli eslatmalar."
      />

      <div className="settingsgrid">
        <SectionCard
          title="Profil"
          subtitle="Shaxsiy ma’lumotlaringiz — ularni faqat rahbarlar va o‘zingiz ko‘rasiz"
        >
          <div className="profilesummary">
            <Avatar name={user.full_name} size={56} />
            <div>
              <b>{user.full_name}</b>
              <small>{user.position || "Lavozim ko‘rsatilmagan"}</small>
              <div className="profilenames">
                <Badge tone="violet">{roleLabel(user.role)}</Badge>
                <span>{user.email}</span>
              </div>
            </div>
          </div>

          {user.role !== "superadmin" && (
            <div className={`profilenote ${user.profile_completed ? "ok" : "warn"}`}>
              <Icon name={user.profile_completed ? "check" : "alert"} size={15} />
              <span>
                {user.profile_completed
                  ? "Profilingiz to‘liq to‘ldirilgan."
                  : `Profil to‘liq emas. Yetishmayotgan: ${(user.missing_profile_fields || [])
                      .map(profileFieldLabel)
                      .join(", ")}.`}
              </span>
            </div>
          )}

          {profileFlash && (
            <div className="flash" role="status">
              <Icon name="check" size={15} /> {profileFlash}
            </div>
          )}

          <form className="formgrid" onSubmit={saveProfile}>
            <Field label="F.I.Sh" htmlFor="set-name" className="span2">
              <input
                id="set-name"
                value={profile.full_name}
                onChange={(event) =>
                  setProfile({ ...profile, full_name: event.target.value })
                }
                required
              />
            </Field>
            <Field label="Lavozim" htmlFor="set-position">
              <input
                id="set-position"
                value={profile.position}
                onChange={(event) =>
                  setProfile({ ...profile, position: event.target.value })
                }
                placeholder="Matematika o‘qituvchisi"
              />
            </Field>
            <Field label="Telefon" htmlFor="set-phone">
              <input
                id="set-phone"
                value={profile.phone}
                onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
                placeholder="+998 90 123 45 67"
              />
            </Field>
            {needsDirection && (
              <Field label="Yo‘nalish" htmlFor="set-direction">
                <select
                  id="set-direction"
                  value={profile.direction}
                  onChange={(event) =>
                    setProfile({ ...profile, direction: event.target.value })
                  }
                >
                  <option value="">Tanlanmagan</option>
                  {directions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {needsSchool && (
              <Field label="Maktab" htmlFor="set-school">
                <select
                  id="set-school"
                  value={profile.school}
                  onChange={(event) =>
                    setProfile({ ...profile, school: event.target.value })
                  }
                >
                  <option value="">Tanlanmagan</option>
                  {schools.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Tug‘ilgan sana" htmlFor="set-birth">
              <input
                id="set-birth"
                type="date"
                value={profile.birth_date}
                onChange={(event) =>
                  setProfile({ ...profile, birth_date: event.target.value })
                }
              />
            </Field>
            <Field label="Telegram username" htmlFor="set-telegram">
              <input
                id="set-telegram"
                value={profile.telegram_username}
                onChange={(event) =>
                  setProfile({ ...profile, telegram_username: event.target.value })
                }
                placeholder="@username"
              />
            </Field>
            <Field label="Interfeys tili" htmlFor="set-locale" className="span2">
              <select
                id="set-locale"
                value={profile.locale}
                onChange={(event) =>
                  setProfile({ ...profile, locale: event.target.value })
                }
              >
                {LOCALES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            {profileError && (
              <div className="formerror span2" role="alert">
                <Icon name="alert" size={15} /> {profileError}
              </div>
            )}
            <div className="formactions span2">
              <button type="button" className="ghostbtn" onClick={reloadProfile}>
                <Icon name="refresh" size={15} /> Qayta yuklash
              </button>
              <button type="submit" className="primary" disabled={profileSaving}>
                {profileSaving ? <Spinner size={15} /> : <Icon name="save" size={15} />}
                Saqlash
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="Xavfsizlik" subtitle="Parolni yangilash">
          {passwordFlash && (
            <div className="flash" role="status">
              <Icon name="check" size={15} /> {passwordFlash}
            </div>
          )}
          <form className="formgrid" onSubmit={changePassword}>
            <Field label="Joriy parol" htmlFor="set-current" className="span2">
              <input
                id="set-current"
                type="password"
                autoComplete="current-password"
                value={passwords.current_password}
                onChange={(event) =>
                  setPasswords({ ...passwords, current_password: event.target.value })
                }
                required
              />
            </Field>
            <Field label="Yangi parol" htmlFor="set-new" hint="Kamida 6 ta belgi">
              <input
                id="set-new"
                type="password"
                autoComplete="new-password"
                value={passwords.new_password}
                onChange={(event) =>
                  setPasswords({ ...passwords, new_password: event.target.value })
                }
                required
              />
            </Field>
            <Field label="Yangi parolni tasdiqlang" htmlFor="set-confirm">
              <input
                id="set-confirm"
                type="password"
                autoComplete="new-password"
                value={passwords.confirm_password}
                onChange={(event) =>
                  setPasswords({ ...passwords, confirm_password: event.target.value })
                }
                required
              />
            </Field>
            {passwordError && (
              <div className="formerror span2" role="alert">
                <Icon name="alert" size={15} /> {passwordError}
              </div>
            )}
            <div className="formactions span2">
              <button type="submit" className="primary" disabled={passwordSaving}>
                {passwordSaving ? <Spinner size={15} /> : <Icon name="key" size={15} />}
                Parolni yangilash
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="Ovozli eslatmalar" subtitle="Eslatma vaqti kelganda ovoz">
          <div className="soundsetting">
            <span className={`soundicon ${soundEnabled ? "on" : "off"}`}>
              <Icon name={soundEnabled ? "bellRing" : "bell"} size={22} />
            </span>
            <div className="soundtext">
              <b>{soundEnabled ? "Ovoz yoqilgan" : "Ovoz o‘chirilgan"}</b>
              <p>
                Topshiriq eslatmasi vaqti kelganda qo‘ng‘iroq ovozi chalinadi va
                bildirishnoma o‘zbek tilida ovoz chiqarib o‘qiladi.
              </p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(event) => {
                  setSoundEnabled(event.target.checked);
                  if (event.target.checked) testSound();
                }}
                aria-label="Ovozli eslatmalarni yoqish yoki o‘chirish"
              />
              <span className="switchtrack" />
            </label>
          </div>
          <div className="soundactions">
            <button type="button" className="secondary" onClick={testSound}>
              <Icon name="sound" size={15} /> Ovozni sinash
            </button>
            <p className="muted">
              Brauzerlar ovozni faqat sahifadagi bosishdan keyin ijro etadi. Shu
              sabab birinchi kirishda ovoz avtomatik yoqiladi.
            </p>
          </div>
        </SectionCard>

        <SectionCard
          title="Bildirishnomalar"
          subtitle="Ilova yopiq bo‘lganda ham eslatmalar telefon ekraniga keladi"
        >
          <div className="pushcard">
            <span className={`soundicon ${pushState === "on" ? "on" : "off"}`}>
              <Icon name="bellRing" size={22} />
            </span>
            <div className="soundtext">
              <b>
                {pushState === "on"
                  ? "Bildirishnomalar yoqilgan"
                  : pushState === "unsupported"
                    ? "Qo‘llab-quvvatlanmaydi"
                    : pushState === "blocked"
                      ? "Brauzerda taqiqlangan"
                      : "Bildirishnomalar o‘chirilgan"}
              </b>
              <p>
                {pushState === "unsupported"
                  ? "Bu qurilma brauzer push’ini qo‘llamaydi. Android ilovada bildirishnomalar avtomatik ishlaydi."
                  : pushState === "blocked"
                    ? "Brauzer sozlamalarida bu sayt uchun bildirishnomalarga ruxsat bering, so‘ng sahifani yangilang."
                    : "Muddat yaqinlashganda va yangi topshiriq kelganda telefon o‘zi ogohlantiradi."}
              </p>
            </div>
            {pushSupported() && (
              <label className="switch">
                <input
                  type="checkbox"
                  checked={pushState === "on"}
                  disabled={pushBusy || pushState === "blocked" || pushState === "checking"}
                  onChange={(event) => togglePush(event.target.checked)}
                  aria-label="Bildirishnomalarni yoqish yoki o‘chirish"
                />
                <span className="switchtrack" />
              </label>
            )}
          </div>
          {pushMessage && (
            <p className="muted" role="status">
              {pushMessage}
            </p>
          )}
        </SectionCard>

        {isNativeApp() && (
          <SectionCard
            title="Ilova versiyasi"
            subtitle="Yangi versiya chiqsa, ilova o'zi yuklab o'rnatadi"
          >
            <div className="pushcard">
              <span className="soundicon on">
                <Icon name="download" size={22} />
              </span>
              <div className="soundtext">
                <b>Versiya {appVersion?.versionName || "—"}</b>
                <p>
                  Ilova har ochilishda yangilanishni tekshiradi. Yangi versiya
                  bo‘lsa, oyna chiqadi va yangilanish shu yerda yuklanadi —
                  brauzerga o‘tish shart emas.
                </p>
              </div>
              <button
                type="button"
                className="ghostbtn"
                onClick={() => {
                  if (checkNativeUpdate()) {
                    setVersionMessage("Tekshirilmoqda... yangi versiya bo‘lsa oyna ochiladi.");
                  } else {
                    setVersionMessage("Yangilanishni faqat Android ilovada tekshirish mumkin.");
                  }
                }}
              >
                <Icon name="refresh" size={15} /> Tekshirish
              </button>
            </div>
            {versionMessage && (
              <p className="muted" role="status">
                {versionMessage}
              </p>
            )}
          </SectionCard>
        )}

        <SectionCard
          title="Tashkilot"
          subtitle={
            organization.data
              ? `${ORG_KIND[organization.data.kind] || organization.data.kind}`
              : "Ma’lumot yuklanmoqda"
          }
          actions={
            organization.data ? (
              <Badge tone={organization.data.is_active ? "approved" : "muted"}>
                {organization.data.is_active ? "Faol" : "Nofaol"}
              </Badge>
            ) : null
          }
        >
          {organization.loading && <LoadingBlock />}
          {organization.error && (
            <ErrorState error={organization.error} onRetry={organization.reload} />
          )}
          {orgFlash && (
            <div className="flash" role="status">
              <Icon name="check" size={15} /> {orgFlash}
            </div>
          )}
          {org && !organization.loading && !organization.error && (
            <form className="formgrid" onSubmit={saveOrganization}>
              <Field label="Tashkilot nomi" htmlFor="org-name" className="span2">
                <input
                  id="org-name"
                  value={org.name}
                  disabled={!canEditOrg}
                  onChange={(event) => setOrg({ ...org, name: event.target.value })}
                  required
                />
              </Field>
              <Field label="Qisqa nom" htmlFor="org-short">
                <input
                  id="org-short"
                  value={org.short_name}
                  disabled={!canEditOrg}
                  onChange={(event) => setOrg({ ...org, short_name: event.target.value })}
                />
              </Field>
              <Field label="Turi" htmlFor="org-kind">
                <select
                  id="org-kind"
                  value={org.kind}
                  disabled={!canEditOrg}
                  onChange={(event) => setOrg({ ...org, kind: event.target.value })}
                >
                  {Object.entries(ORG_KIND).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Viloyat / tuman" htmlFor="org-region">
                <input
                  id="org-region"
                  value={org.region}
                  disabled={!canEditOrg}
                  onChange={(event) => setOrg({ ...org, region: event.target.value })}
                />
              </Field>
              <Field label="Manzil" htmlFor="org-address">
                <input
                  id="org-address"
                  value={org.address}
                  disabled={!canEditOrg}
                  onChange={(event) => setOrg({ ...org, address: event.target.value })}
                />
              </Field>
              <Field label="Aloqa email" htmlFor="org-email">
                <input
                  id="org-email"
                  type="email"
                  value={org.contact_email}
                  disabled={!canEditOrg}
                  onChange={(event) =>
                    setOrg({ ...org, contact_email: event.target.value })
                  }
                />
              </Field>
              <Field label="Aloqa telefon" htmlFor="org-phone">
                <input
                  id="org-phone"
                  value={org.contact_phone}
                  disabled={!canEditOrg}
                  onChange={(event) =>
                    setOrg({ ...org, contact_phone: event.target.value })
                  }
                />
              </Field>
              {orgError && (
                <div className="formerror span2" role="alert">
                  <Icon name="alert" size={15} /> {orgError}
                </div>
              )}
              {canEditOrg ? (
                <div className="formactions span2">
                  <button type="submit" className="primary" disabled={orgSaving}>
                    {orgSaving ? <Spinner size={15} /> : <Icon name="save" size={15} />}
                    Tashkilotni saqlash
                  </button>
                </div>
              ) : (
                <p className="muted span2">
                  Tashkilot ma’lumotlarini faqat tuman administratori o‘zgartira oladi.
                </p>
              )}
            </form>
          )}
        </SectionCard>

        <SectionCard title="Rol va ruxsatlar" subtitle="Sizning hisobingiz imkoniyatlari">
          <ul className="permissionlist">
            <li>
              <Icon name="shield" size={16} />
              <span>
                <b>{ROLE_META[user.role]?.label || user.role}</b>
                <small>{user.email}</small>
              </span>
            </li>
            <li>
              <Icon name="building" size={16} />
              <span>
                <b>{user.school || (user.direction ? "Tuman yo‘nalishi" : "Biriktirilmagan")}</b>
                <small>
                  {user.direction
                    ? `Yo‘nalish: ${
                        directions.find((item) => item.value === user.direction)?.label ||
                        user.direction
                      }`
                    : "Maktab / yo‘nalish"}
                </small>
              </span>
            </li>
            <li>
              <Icon name="bellRing" size={16} />
              <span>
                <b>Ovozli eslatmalar</b>
                <small>Tizimga kirganda avtomatik yoqiladi</small>
              </span>
            </li>
          </ul>
        </SectionCard>
      </div>
    </>
  );
}
