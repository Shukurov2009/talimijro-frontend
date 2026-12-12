import React, { useMemo, useState } from "react";
import { api } from "../api";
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
  MONTH_NAMES,
  PLAN_STATUS_META,
  canManage,
  formatDate,
} from "../utils.js";

const PLAN_ITEM_STATUS = {
  pending: { label: "Kutilmoqda", tone: "muted" },
  in_progress: { label: "Jarayonda", tone: "progress" },
  done: { label: "Bajarildi", tone: "approved" },
  cancelled: { label: "Bekor qilingan", tone: "cancelled" },
};

function planTone(status) {
  if (status === "active") return "approved";
  if (status === "completed") return "new";
  if (status === "archived") return "muted";
  return "warn";
}

export default function PlansPage({ user }) {
  const manager = canManage(user.role);
  const now = useMemo(() => new Date(), []);
  const [year] = useState(now.getFullYear());
  const [month] = useState(now.getMonth() + 1);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    year: now.getFullYear(),
    academic_year: `${now.getFullYear()}-${now.getFullYear() + 1}`,
    description: "",
    department_id: "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [flash, setFlash] = useState("");
  const [pageError, setPageError] = useState("");

  const plans = useApi("/plans?page_size=20");
  const monthly = useApi(`/plans/monthly?year=${year}&month=${month}&page_size=10`);
  const departments = useApi("/departments", { enabled: createOpen });

  async function createPlan(event) {
    event.preventDefault();
    if (form.title.trim().length < 3) {
      setFormError("Reja nomi kamida 3 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api("/plans", {
        method: "POST",
        body: {
          title: form.title.trim(),
          year: Number(form.year),
          academic_year: form.academic_year || null,
          description: form.description.trim() || null,
          department_id: form.department_id || null,
          status: "active",
        },
      });
      setCreateOpen(false);
      setForm((value) => ({ ...value, title: "", description: "" }));
      setFlash("Yangi yillik reja yaratildi.");
      plans.reload();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function generateMonthly(plan) {
    setPageError("");
    try {
      await api(`/plans/${plan.id}/generate-monthly`, {
        method: "POST",
        body: {
          year,
          month,
          create_tasks: true,
          overwrite: false,
        },
      });
      setFlash(`${MONTH_NAMES[month - 1]} uchun oylik reja yaratildi.`);
      monthly.reload();
      plans.reload();
    } catch (error) {
      setPageError(error.message);
    }
  }

  async function updateMonthlyItem(monthlyPlan, item, status) {
    setPageError("");
    try {
      await api(`/plans/monthly/${monthlyPlan.id}/items/${item.id}`, {
        method: "PATCH",
        body: { status },
      });
      monthly.reload();
    } catch (error) {
      setPageError(error.message);
    }
  }

  return (
    <>
      <PageHeader
        title="Rejalar"
        subtitle="Yillik ish rejalari va joriy oy uchun vazifalar."
        actions={
          manager && (
            <button type="button" className="primary" onClick={() => setCreateOpen(true)}>
              <Icon name="plus" size={16} /> Yangi yillik reja
            </button>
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

      <SectionCard title="Yillik rejalar" subtitle="Tasdiqlangan va faol ish rejalari">
        {plans.loading && <LoadingBlock />}
        {plans.error && <ErrorState error={plans.error} onRetry={plans.reload} />}
        {!plans.loading && !plans.error && (
          (plans.data?.items || []).length ? (
            <div className="plancards">
              {plans.data.items.map((plan) => (
                <div className="plancard" key={plan.id}>
                  <div className="planhead">
                    <span className="planicon">
                      <Icon name="plan" size={19} />
                    </span>
                    <div className="planmain">
                      <b>{plan.title}</b>
                      <small>
                        {plan.year} · {plan.department?.name || "Umumiy"} ·{" "}
                        {(plan.items || []).length} ta band
                      </small>
                    </div>
                    <Badge tone={planTone(plan.status)}>
                      {PLAN_STATUS_META[plan.status] || plan.status}
                    </Badge>
                    {manager && (
                      <button
                        type="button"
                        className="ghostbtn"
                        onClick={() => generateMonthly(plan)}
                        title="Joriy oy uchun oylik reja yaratish"
                      >
                        <Icon name="calendar" size={15} /> Oylik reja
                      </button>
                    )}
                  </div>
                  {(plan.items || []).length > 0 && (
                    <details className="planitems">
                      <summary>Reja bandlari ({(plan.items || []).length})</summary>
                      <ul>
                        {plan.items.map((item) => (
                          <li key={item.id}>
                            <span className="plannum">{item.order_index + 1}</span>
                            <div>
                              <b>{item.title}</b>
                              {item.description && <p>{item.description}</p>}
                              <div className="planmeta">
                                {item.area && <span>{item.area}</span>}
                                <span>
                                  <Icon name="calendar" size={12} />{" "}
                                  {(item.months || []).map((value) => MONTH_NAMES[value - 1]).join(", ") || "—"}
                                </span>
                                {item.day_of_month && <span>{item.day_of_month}-kun</span>}
                                {item.responsible_user && (
                                  <span>
                                    <Icon name="user" size={12} />{" "}
                                    {item.responsible_user.full_name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="plan"
              title="Yillik reja yo‘q"
              text="Yangi yillik reja yaratib, oylik vazifalarni avtomatik shakllantiring."
              action={
                manager ? (
                  <button type="button" className="secondary" onClick={() => setCreateOpen(true)}>
                    <Icon name="plus" size={15} /> Reja yaratish
                  </button>
                ) : null
              }
            />
          )
        )}
      </SectionCard>

      <SectionCard
        title={`${MONTH_NAMES[month - 1]} ${year} — oylik reja`}
        subtitle="Shu oy uchun rejalashtirilgan vazifalar"
        actions={<Badge tone="new">{monthly.data?.total || 0} ta reja</Badge>}
      >
        {monthly.loading && <LoadingBlock />}
        {monthly.error && <ErrorState error={monthly.error} onRetry={monthly.reload} />}
        {!monthly.loading && !monthly.error && (
          (monthly.data?.items || []).length ? (
            <div className="monthlyplans">
              {monthly.data.items.map((plan) => (
                <div className="monthlycard" key={plan.id}>
                  <div className="monthlyhead">
                    <b>{plan.title}</b>
                    <Badge tone={plan.status === "active" ? "approved" : "muted"}>
                      {PLAN_STATUS_META[plan.status] || plan.status}
                    </Badge>
                  </div>
                  <ul className="monthlyitems">
                    {(plan.items || []).map((item) => {
                      const meta = PLAN_ITEM_STATUS[item.status] || PLAN_ITEM_STATUS.pending;
                      return (
                        <li key={item.id}>
                          <div>
                            <b>{item.title}</b>
                            <small>
                              {item.due_date ? `Muddat: ${formatDate(item.due_date)}` : "Muddat belgilanmagan"}
                              {item.responsible_user
                                ? ` · ${item.responsible_user.full_name}`
                                : ""}
                            </small>
                          </div>
                          {manager ? (
                            <select
                              className="field small"
                              aria-label={`${item.title} holati`}
                              value={item.status}
                              onChange={(event) => updateMonthlyItem(plan, item, event.target.value)}
                            >
                              {Object.entries(PLAN_ITEM_STATUS).map(([value, option]) => (
                                <option key={value} value={value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="calendar"
              title="Bu oy uchun reja yaratilmagan"
              text={
                manager
                  ? "Yillik reja kartasidagi “Oylik reja” tugmasi orqali yarating."
                  : "Rahbar oylik rejani yaratgach, vazifalar shu yerda ko‘rinadi."
              }
            />
          )
        )}
      </SectionCard>

      {createOpen && (
        <Modal
          open
          title="Yangi yillik reja"
          subtitle="Reja yaratilgach, oylik vazifalarni avtomatik shakllantirish mumkin."
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setCreateOpen(false)}>
                Bekor qilish
              </button>
              <button type="submit" form="plan-form" className="primary" disabled={saving}>
                {saving ? <Spinner size={15} /> : <Icon name="save" size={15} />} Yaratish
              </button>
            </>
          }
        >
          <form id="plan-form" className="formgrid" onSubmit={createPlan}>
            <Field label="Reja nomi" htmlFor="plan-title" className="span2">
              <input
                id="plan-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="2026-2027 o‘quv yili ish rejasi"
                required
                autoFocus
              />
            </Field>
            <Field label="Yil" htmlFor="plan-year">
              <input
                id="plan-year"
                type="number"
                min="2000"
                max="2100"
                value={form.year}
                onChange={(event) => setForm({ ...form, year: event.target.value })}
              />
            </Field>
            <Field label="O‘quv yili" htmlFor="plan-academic">
              <input
                id="plan-academic"
                value={form.academic_year}
                onChange={(event) => setForm({ ...form, academic_year: event.target.value })}
                placeholder="2026-2027"
              />
            </Field>
            <Field label="Bo‘lim" htmlFor="plan-department" className="span2">
              <select
                id="plan-department"
                value={form.department_id}
                onChange={(event) => setForm({ ...form, department_id: event.target.value })}
              >
                <option value="">Umumiy (barcha bo‘limlar)</option>
                {(departments.data || []).map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tavsif" htmlFor="plan-description" className="span2">
              <textarea
                id="plan-description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Reja haqida qisqa izoh"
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
    </>
  );
}
