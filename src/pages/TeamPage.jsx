import React, { useEffect, useMemo, useState } from "react";
import { api, buildQuery } from "../api";
import { useApi } from "../hooks.js";
import { Icon } from "../components/Icon.jsx";
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  LoadingBlock,
  Modal,
  PageHeader,
  SectionCard,
  Spinner,
} from "../components/ui.jsx";
import {
  DIRECTION_META,
  DIRECTION_ORDER,
  ROLE_META,
  canCreateAccounts,
  directionLabel,
  formatDate,
  formatDateTime,
  profileFieldLabel,
  roleLabel,
  roleNeedsDirection,
  roleNeedsSchool,
} from "../utils.js";

const ROLE_TONE = {
  superadmin: "violet",
  admin: "blue",
  manager: "amber",
  executor: "green",
  district_advisor: "violet",
  district_coordinator: "blue",
  district_leader: "teal",
  school_advisor: "blue",
  school_coordinator: "amber",
  school_leader: "green",
};

const EMPTY_FORM = {
  role: "school_coordinator",
  direction: "",
  school: "",
  full_name: "",
  email: "",
  phone: "",
  birth_date: "",
  telegram_username: "",
};

function suggestedName(role, direction, school) {
  const dirLabel = DIRECTION_META[direction] || "";
  switch (role) {
    case "district_advisor":
      return "Tuman maslahatchisi";
    case "district_leader":
      return "Tuman kelajak lideri";
    case "district_coordinator":
      return `Tuman koordinatori — ${dirLabel}`.trim();
    case "school_advisor":
      return `${school} maslahatchisi`;
    case "school_coordinator":
      return `${school} — ${dirLabel} koordinatori`;
    case "school_leader":
      return `${school} kelajak lideri`;
    default:
      return "Foydalanuvchi";
  }
}

function buildGroups(user, schoolCount, directionCount) {
  const schools = schoolCount || 63;
  const council = (directionCount || DIRECTION_ORDER.length) + 1;
  const schoolGroup = (key, title, extra) => ({
    key,
    title,
    expected: schools,
    source: "credentials",
    readOnly: false,
    ...extra,
  });
  const councilGroup = (key, title, extra) => ({
    key,
    title,
    expected: council,
    source: "credentials",
    readOnly: false,
    ...extra,
  });

  switch (user.role) {
    case "superadmin":
    case "admin": {
      const groups = [
        {
          key: "district_advisor",
          title: "Tuman maslahatchisi",
          expected: 1,
          source: "credentials",
          readOnly: false,
          roles: ["district_advisor"],
          target: null,
          allowCreate: true,
        },
        schoolGroup("school_advisors", "Maktab maslahatchilari", {
          roles: ["school_advisor"],
          target: "school_advisors",
        }),
        schoolGroup("school_leaders", "Maktab liderlari", {
          roles: ["school_leader"],
          target: "school_leaders",
        }),
        councilGroup("district_council", "Tuman kengashi", {
          roles: ["district_coordinator", "district_leader"],
          target: "district_council",
        }),
      ];
      for (const direction of DIRECTION_ORDER) {
        groups.push(
          schoolGroup(
            `coordinators_${direction}`,
            `${DIRECTION_META[direction] || direction} koordinatorlari`,
            {
              roles: ["school_coordinator"],
              target: "school_coordinators",
              direction,
            },
          ),
        );
      }
      return groups;
    }
    case "district_advisor":
      return [
        councilGroup("district_council", "Tuman kengashi", {
          roles: ["district_coordinator", "district_leader"],
          source: "users",
          readOnly: true,
          target: null,
        }),
        schoolGroup("school_advisors", "Maktab maslahatchilari", {
          roles: ["school_advisor"],
          target: "school_advisors",
        }),
      ];
    case "district_coordinator":
      return [
        schoolGroup(
          `coordinators_${user.direction || "all"}`,
          `Maktab ${DIRECTION_META[user.direction] || user.direction || ""} koordinatorlari`,
          {
            roles: ["school_coordinator"],
            target: "school_coordinators",
            direction: user.direction || null,
          },
        ),
      ];
    case "district_leader":
      return [
        schoolGroup("school_leaders", "Maktab liderlari", {
          roles: ["school_leader"],
          target: "school_leaders",
        }),
      ];
    case "school_advisor":
      return [
        {
          key: "school_team",
          title: "Maktab kengashi",
          expected: council,
          source: "credentials",
          readOnly: false,
          roles: ["school_coordinator", "school_leader"],
          target: "school_team",
          school: user.school || null,
        },
      ];
    default:
      return [];
  }
}

function credentialsToText(rows, withPassword) {
  return rows
    .map((row) =>
      [
        row.full_name,
        row.school || directionLabel(row.direction) || "",
        row.email,
        withPassword ? row.password || "—" : "",
        roleLabel(row.role),
      ].join("\t"),
    )
    .join("\n");
}

export default function TeamPage({ user }) {
  const canCreate = canCreateAccounts(user.role);
  const catalog = useApi("/catalog");
  const schoolCount = catalog.data?.schools?.length || 63;
  const directionCount = catalog.data?.directions?.length || DIRECTION_ORDER.length;
  const groups = useMemo(
    () => buildGroups(user, schoolCount, directionCount),
    [user, schoolCount, directionCount],
  );

  const [activeKey, setActiveKey] = useState(groups[0]?.key || "");
  const [query, setQuery] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkError, setBulkError] = useState("");

  const [generated, setGenerated] = useState(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [profileTarget, setProfileTarget] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [showProfilePassword, setShowProfilePassword] = useState(false);

  const [flash, setFlash] = useState("");
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    if (groups.length && !groups.some((group) => group.key === activeKey)) {
      setActiveKey(groups[0].key);
    }
  }, [groups, activeKey]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 4500);
    return () => clearTimeout(timer);
  }, [flash]);

  const activeGroup = groups.find((group) => group.key === activeKey) || groups[0];

  const dataPath = useMemo(() => {
    if (!activeGroup) return null;
    const base = activeGroup.source === "users" ? "/users" : "/users/credentials";
    return `${base}${buildQuery({
      page_size: 500,
      roles: activeGroup.roles.join(","),
      direction: activeGroup.direction,
      school: activeGroup.school,
    })}`;
  }, [activeGroup]);

  const data = useApi(dataPath, { enabled: Boolean(activeGroup) });

  const directions = catalog.data?.directions || [];
  const schools = catalog.data?.schools || [];

  const rows = useMemo(() => {
    const list = data.data?.items || [];
    const needle = query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((row) =>
      [row.full_name, row.email, row.school, directionLabel(row.direction)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [data.data, query]);

  const expected = activeGroup?.expected || 0;
  const existing = data.data?.total || 0;
  const missing = Math.max(expected - existing, 0);
  const canManageGroup =
    (Boolean(activeGroup?.target) || Boolean(activeGroup?.allowCreate)) &&
    !activeGroup?.readOnly &&
    canCreate;
  const canBulkGenerate =
    Boolean(activeGroup?.target) && !activeGroup?.readOnly && canCreate;

  function pushFlash(message) {
    setFlash(message);
    setPageError("");
  }

  function openCreate() {
    if (!activeGroup) return;
    setForm({
      ...EMPTY_FORM,
      role: activeGroup.roles[0] || EMPTY_FORM.role,
      direction: activeGroup.direction || "",
      school: activeGroup.school || "",
    });
    setFormError("");
    setCreateOpen(true);
  }

  function changeRole(value) {
    setForm((current) => ({
      ...current,
      role: value,
      direction: roleNeedsDirection(value) ? current.direction : "",
      school: roleNeedsSchool(value) ? current.school : "",
    }));
  }

  async function createUser(event) {
    event.preventDefault();
    if (roleNeedsDirection(form.role) && !form.direction) {
      setFormError("Yo‘nalishni tanlang.");
      return;
    }
    if (roleNeedsSchool(form.role) && !form.school) {
      setFormError("Maktabni tanlang.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const created = await api("/users", {
        method: "POST",
        body: {
          role: form.role,
          direction: roleNeedsDirection(form.role) ? form.direction : null,
          school: roleNeedsSchool(form.role) ? form.school : null,
          full_name:
            form.full_name.trim() ||
            suggestedName(form.role, form.direction, form.school),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          birth_date: form.birth_date || null,
          telegram_username: form.telegram_username.trim() || null,
        },
      });
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setGenerated({
        title: activeGroup?.title || "Yangi hisob",
        total: 1,
        created: 1,
        skipped: 0,
        users: [created],
      });
      setResultOpen(true);
      pushFlash("Hisob yaratildi. Login va parol saqlandi.");
      data.reload();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function generateGroup() {
    if (!activeGroup?.target) return;
    setBulkLoading(true);
    setBulkError("");
    try {
      const result = await api("/users/bulk/generate", {
        method: "POST",
        body: {
          target: activeGroup.target,
          direction: activeGroup.direction || null,
        },
      });
      setBulkOpen(false);
      setGenerated({ ...result, title: activeGroup.title });
      setResultOpen(true);
      pushFlash(
        `${result.created} ta hisob yaratildi${
          result.skipped ? `, ${result.skipped} tasi allaqachon mavjud edi` : ""
        }.`,
      );
      data.reload();
    } catch (error) {
      setBulkError(error.message);
    } finally {
      setBulkLoading(false);
    }
  }

  async function resetPassword() {
    if (!resetTarget) return;
    setResetting(true);
    try {
      const result = await api(`/users/${resetTarget.id}/reset-password`, {
        method: "POST",
      });
      setResetTarget(null);
      setGenerated({
        title: result.user.full_name,
        total: 1,
        created: 1,
        skipped: 0,
        users: [
          { ...result.user, initial_password: result.password },
        ],
      });
      setResultOpen(true);
      pushFlash("Yangi parol yaratildi va saqlandi.");
      data.reload();
    } catch (error) {
      setPageError(error.message);
    } finally {
      setResetting(false);
    }
  }

  async function openProfile(row) {
    setProfileTarget(row);
    setProfileData(null);
    setProfileError("");
    setProfileLoading(true);
    setShowProfilePassword(false);
    try {
      const fresh = await api(`/users/${row.id}`);
      setProfileData(fresh);
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileLoading(false);
    }
  }

  function closeProfile() {
    setProfileTarget(null);
    setProfileData(null);
    setProfileError("");
    setShowProfilePassword(false);
  }

  async function deactivateUser() {
    if (!deactivateTarget) return;
    try {
      await api(`/users/${deactivateTarget.id}`, { method: "DELETE" });
      setDeactivateTarget(null);
      pushFlash("Foydalanuvchi bloklandi.");
      data.reload();
    } catch (error) {
      setPageError(error.message);
    }
  }

  async function copyRows(list, withPassword) {
    try {
      await navigator.clipboard.writeText(credentialsToText(list, withPassword));
      pushFlash("Login va parollar nusxalandi.");
    } catch {
      setPageError("Nusxalash imkoni bo‘lmadi. Matnni qo‘lda belgilang.");
    }
  }

  if (!activeGroup) {
    return (
      <>
        <PageHeader title="Hisoblar" subtitle="Hisoblarni boshqarish." />
        <EmptyState
          icon="team"
          title="Bu rol uchun hisob boshqaruvi yo‘q"
          text="Siz faqat topshiriqlarni bajarasiz."
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Hisoblar"
        subtitle="Yo‘nalish va maktablar bo‘yicha login/parollarni guruhlab boshqaring."
        actions={
          canManageGroup && (
            <>
              <button type="button" className="secondary" onClick={openCreate}>
                <Icon name="plus" size={16} /> Yangi hisob
              </button>
              {canBulkGenerate && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    setBulkError("");
                    setBulkOpen(true);
                  }}
                >
                  <Icon name="key" size={16} /> Barchasini yaratish
                </button>
              )}
            </>
          )
        }
      />

      {flash && (
        <div className="flash" role="status">
          <Icon name="check" size={15} /> {flash}
        </div>
      )}
      {pageError && (
        <div className="flash error" role="alert">
          <Icon name="alert" size={15} /> {pageError}
          <button type="button" className="flashclose" onClick={() => setPageError("")}>
            <Icon name="close" size={13} />
          </button>
        </div>
      )}

      <div className="reporttabs">
        {groups.map((group) => (
          <button
            key={group.key}
            type="button"
            className={`reporttab ${group.key === activeKey ? "active" : ""}`}
            onClick={() => {
              setActiveKey(group.key);
              setQuery("");
            }}
          >
            {group.title}
          </button>
        ))}
      </div>

      <SectionCard
        title={activeGroup.title}
        subtitle={
          activeGroup.readOnly
            ? `Jami ${expected} ta · Ko‘rish uchun (hisob yaratish mumkin emas)`
            : `Jami ${expected} ta · Yaratilgan ${existing} ta · Yaratilmagan ${missing} ta`
        }
        actions={
          <>
            <button type="button" className="ghostbtn" onClick={data.reload}>
              <Icon name="refresh" size={15} /> Yangilash
            </button>
            {rows.length > 0 && (
              <button
                type="button"
                className="ghostbtn"
                onClick={() => copyRows(rows, !activeGroup.readOnly)}
              >
                <Icon name="docs" size={15} /> Nusxalash
              </button>
            )}
          </>
        }
      >
        <div className="filters">
          <div className="searchfield">
            <Icon name="search" size={16} />
            <input
              type="search"
              placeholder="Ism, login yoki maktab bo‘yicha qidirish..."
              aria-label="Hisobni qidirish"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>

        {data.loading && <LoadingBlock />}
        {data.error && <ErrorState error={data.error} onRetry={data.reload} />}
        {!data.loading && !data.error && (
          rows.length ? (
            <div className="tablewrap">
              <table className="reporttable">
                <thead>
                  <tr>
                    <th>F.I.Sh</th>
                    <th>Rol</th>
                    <th>Maktab / yo‘nalish</th>
                    <th>Login</th>
                    {!activeGroup.readOnly && <th>Parol</th>}
                    <th>Holat</th>
                    {canManageGroup && <th />}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className={`clickable ${row.is_active ? "" : "inactive"}`}
                      onClick={() => openProfile(row)}
                      title="Ma’lumotlarni ko‘rish"
                    >
                      <td>{row.full_name}</td>
                      <td>
                        <Badge tone={ROLE_TONE[row.role] || "muted"}>
                          {roleLabel(row.role)}
                        </Badge>
                      </td>
                      <td>{row.school || directionLabel(row.direction) || "—"}</td>
                      <td>{row.email}</td>
                      {!activeGroup.readOnly && (
                        <td>
                          <code>{row.password || "—"}</code>
                        </td>
                      )}
                      <td>
                        {row.is_active ? "Faol" : <span className="muted">Bloklangan</span>}
                      </td>
                      {canManageGroup && (
                        <td>
                          <div className="personactions">
                            {row.is_active && (
                              <button
                                type="button"
                                className="ghostbtn"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setResetTarget(row);
                                }}
                              >
                                <Icon name="key" size={14} /> Yangilash
                              </button>
                            )}
                            {row.is_active && (
                              <button
                                type="button"
                                className="ghostbtn danger"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setDeactivateTarget(row);
                                }}
                              >
                                <Icon name="trash" size={14} /> Bloklash
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="team"
              title={query ? "Hech narsa topilmadi" : "Hali hisob yaratilmagan"}
              text={
                query
                  ? "Qidiruvni o‘zgartirib ko‘ring."
                  : canManageGroup
                    ? "«Barchasini yaratish» tugmasi barcha login va parollarni bir marta yaratadi."
                    : "Bu guruhda hisoblar hali mavjud emas."
              }
            />
          )
        )}
      </SectionCard>

      {createOpen && (
        <Modal
          open
          title="Yangi hisob"
          subtitle={`${activeGroup.title}. Tizim login va parolni avtomatik yaratadi.`}
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setCreateOpen(false)}>
                Bekor qilish
              </button>
              <button type="submit" form="account-form" className="primary" disabled={saving}>
                {saving ? <Spinner size={15} /> : <Icon name="save" size={15} />} Yaratish
              </button>
            </>
          }
        >
          <form id="account-form" className="formgrid" onSubmit={createUser}>
            <Field label="Rol" htmlFor="acc-role" className="span2">
              <select
                id="acc-role"
                value={form.role}
                onChange={(event) => changeRole(event.target.value)}
              >
                {activeGroup.roles.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_META[role]?.label || roleLabel(role)}
                  </option>
                ))}
              </select>
            </Field>
            {roleNeedsDirection(form.role) && (
              <Field label="Yo‘nalish" htmlFor="acc-direction">
                <select
                  id="acc-direction"
                  value={form.direction}
                  onChange={(event) => setForm({ ...form, direction: event.target.value })}
                  disabled={Boolean(activeGroup.direction)}
                  required
                >
                  <option value="">Tanlang</option>
                  {directions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {roleNeedsSchool(form.role) && (
              <Field label="Maktab" htmlFor="acc-school">
                <select
                  id="acc-school"
                  value={form.school}
                  onChange={(event) => setForm({ ...form, school: event.target.value })}
                  disabled={Boolean(activeGroup.school)}
                  required
                >
                  <option value="">Tanlang</option>
                  {schools.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field
              label="F.I.Sh"
              htmlFor="acc-name"
              className="span2"
              hint="Bo‘sh qoldirilsa, rol va maktab bo‘yicha standart nom beriladi."
            >
              <input
                id="acc-name"
                value={form.full_name}
                onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                placeholder="Karimova Nilufar"
                autoFocus
              />
            </Field>
            <Field
              label="Email (login)"
              htmlFor="acc-email"
              hint="Bo‘sh qoldirilsa, tizim avtomatik yaratadi."
            >
              <input
                id="acc-email"
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="ixtiyoriy@edutask.uz"
              />
            </Field>
            <Field label="Telefon" htmlFor="acc-phone">
              <input
                id="acc-phone"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                placeholder="+998 90 123 45 67"
              />
            </Field>
            <Field label="Tug‘ilgan sana" htmlFor="acc-birth">
              <input
                id="acc-birth"
                type="date"
                value={form.birth_date}
                onChange={(event) => setForm({ ...form, birth_date: event.target.value })}
              />
            </Field>
            <Field label="Telegram username" htmlFor="acc-telegram">
              <input
                id="acc-telegram"
                value={form.telegram_username}
                onChange={(event) =>
                  setForm({ ...form, telegram_username: event.target.value })
                }
                placeholder="@username"
              />
            </Field>
            {formError && (
              <div className="formerror span2" role="alert">
                <Icon name="alert" size={15} /> {formError}
              </div>
            )}
          </form>
        </Modal>
      )}

      {bulkOpen && (
        <Modal
          open
          title="Barchasini yaratish"
          subtitle={activeGroup.title}
          onClose={() => setBulkOpen(false)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setBulkOpen(false)}>
                Bekor qilish
              </button>
              <button
                type="button"
                className="primary"
                onClick={generateGroup}
                disabled={bulkLoading}
              >
                {bulkLoading ? <Spinner size={15} /> : <Icon name="key" size={15} />} Yaratish
              </button>
            </>
          }
        >
          <p className="muted">
            <b>{expected} ta</b> hisob uchun login va parol avtomatik yaratiladi.
            Allaqachon mavjud hisoblar o‘tkazib yuboriladi, shuning uchun tugmani
            qayta bosish xavfsiz.
          </p>
          <p className="muted">
            Yaratilgan login va parollar darhol jadvalda va nusxalash oynasida
            ko‘rinadi.
          </p>
          {bulkError && (
            <div className="formerror" role="alert">
              <Icon name="alert" size={15} /> {bulkError}
            </div>
          )}
        </Modal>
      )}

      {profileTarget && (
        <Modal
          open
          title={profileTarget.full_name || "Xodim ma’lumotlari"}
          subtitle={roleLabel(profileTarget.role)}
          onClose={closeProfile}
          footer={
            <button type="button" className="secondary" onClick={closeProfile}>
              Yopish
            </button>
          }
        >
          {profileLoading && <LoadingBlock />}
          {profileError && <ErrorState error={profileError} />}
          {!profileLoading && !profileError && (
            <div className="profilecard">
              <div className="profilegrid">
                <div>
                  <span>F.I.Sh</span>
                  <b>{profileData?.full_name || profileTarget.full_name || "—"}</b>
                </div>
                <div>
                  <span>Rol</span>
                  <b>{roleLabel(profileData?.role || profileTarget.role)}</b>
                </div>
                <div>
                  <span>Maktab / yo‘nalish</span>
                  <b>
                    {profileData?.school ||
                      profileTarget.school ||
                      directionLabel(profileData?.direction || profileTarget.direction) ||
                      "—"}
                  </b>
                </div>
                <div>
                  <span>Holat</span>
                  <b>
                    {(profileData?.is_active ?? profileTarget.is_active) ? (
                      "Faol"
                    ) : (
                      <span className="muted">Bloklangan</span>
                    )}
                  </b>
                </div>
                <div>
                  <span>Login</span>
                  <b>{profileData?.email || profileTarget.email || "—"}</b>
                </div>
                {!activeGroup.readOnly && (
                  <div>
                    <span>Parol</span>
                    <b className="passwordline">
                      <code>
                        {showProfilePassword
                          ? profileTarget.password || "—"
                          : "••••••••"}
                      </code>
                      <button
                        type="button"
                        className="ghostbtn"
                        onClick={() => setShowProfilePassword((value) => !value)}
                        aria-label={showProfilePassword ? "Parolni yashirish" : "Parolni ko‘rish"}
                      >
                        <Icon name={showProfilePassword ? "eyeOff" : "eye"} size={14} />
                      </button>
                    </b>
                  </div>
                )}
                <div>
                  <span>Telefon</span>
                  <b>{profileData?.phone || "—"}</b>
                </div>
                <div>
                  <span>Lavozim</span>
                  <b>{profileData?.position || "—"}</b>
                </div>
                <div>
                  <span>Tug‘ilgan sana</span>
                  <b>{profileData?.birth_date ? formatDate(profileData.birth_date) : "—"}</b>
                </div>
                <div>
                  <span>Telegram</span>
                  <b>{profileData?.telegram_username || "—"}</b>
                </div>
                <div>
                  <span>Oxirgi kirish</span>
                  <b>
                    {profileData?.last_login_at
                      ? formatDateTime(profileData.last_login_at)
                      : "—"}
                  </b>
                </div>
              </div>

              {profileData && !profileData.profile_completed && (
                <div className="profilenote warn">
                  <Icon name="alert" size={15} />
                  <span>
                    Profil to‘liq emas. Yetishmayotgan:{" "}
                    {(profileData.missing_profile_fields || [])
                      .map(profileFieldLabel)
                      .join(", ") || "—"}
                  </span>
                </div>
              )}
              {profileData?.profile_completed && (
                <div className="profilenote ok">
                  <Icon name="check" size={15} /> Profil to‘liq to‘ldirilgan.
                </div>
              )}
              <p className="muted smallnote">
                <Icon name="shield" size={13} /> Telefon, tug‘ilgan sana va Telegram
                ma’lumotlarini faqat rahbarlar va hisob egasi ko‘radi.
              </p>
            </div>
          )}
        </Modal>
      )}

      {resetTarget && (
        <Modal
          open
          title="Parolni yangilash"
          subtitle={resetTarget.full_name}
          onClose={() => setResetTarget(null)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setResetTarget(null)}>
                Bekor qilish
              </button>
              <button
                type="button"
                className="primary"
                onClick={resetPassword}
                disabled={resetting}
              >
                {resetting ? <Spinner size={15} /> : <Icon name="key" size={15} />} Yangilash
              </button>
            </>
          }
        >
          <p className="muted">
            Yangi parol yaratiladi va jadvalda saqlanadi. Foydalanuvchi eski parol
            bilan kira olmaydi.
          </p>
        </Modal>
      )}

      {deactivateTarget && (
        <Modal
          open
          title="Hisobni bloklash"
          subtitle={deactivateTarget.full_name}
          onClose={() => setDeactivateTarget(null)}
          footer={
            <>
              <button
                type="button"
                className="secondary"
                onClick={() => setDeactivateTarget(null)}
              >
                Bekor qilish
              </button>
              <button type="button" className="dangerbtn" onClick={deactivateUser}>
                <Icon name="trash" size={15} /> Bloklash
              </button>
            </>
          }
        >
          <p className="muted">
            Bloklangandan so‘ng xodim tizimga kira olmaydi. Ma’lumotlari va
            topshiriqlari saqlanib qoladi.
          </p>
        </Modal>
      )}

      {resultOpen && generated && (
        <Modal
          open
          wide
          title="Login va parollar"
          subtitle={`${generated.title || ""} · Yaratildi: ${generated.created || 0}${
            generated.skipped ? ` · Mavjud: ${generated.skipped}` : ""
          }`}
          onClose={() => setResultOpen(false)}
          footer={
            <>
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  copyRows(
                    (generated.users || []).map((item) => ({
                      ...item,
                      password: item.initial_password,
                    })),
                    true,
                  )
                }
              >
                <Icon name="docs" size={15} /> Hammasini nusxalash
              </button>
              <button type="button" className="primary" onClick={() => setResultOpen(false)}>
                Yopish
              </button>
            </>
          }
        >
          {generated.users?.length ? (
            <div className="tablewrap">
              <table className="reporttable">
                <thead>
                  <tr>
                    <th>F.I.Sh</th>
                    <th>Rol</th>
                    <th>Maktab / yo‘nalish</th>
                    <th>Login</th>
                    <th>Parol</th>
                  </tr>
                </thead>
                <tbody>
                  {generated.users.map((item, index) => (
                    <tr key={`${item.email}-${index}`}>
                      <td>{item.full_name}</td>
                      <td>{roleLabel(item.role)}</td>
                      <td>{item.school || directionLabel(item.direction) || "—"}</td>
                      <td>{item.email}</td>
                      <td>
                        <code>{item.initial_password || "—"}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="check"
              title="Yangi hisob yaratilmadi"
              text="Barcha hisoblar allaqachon mavjud."
            />
          )}
        </Modal>
      )}
    </>
  );
}
