import React, { useEffect, useMemo, useState } from "react";
import { api, buildQuery } from "../api";
import { useApi } from "../hooks.js";
import { Icon } from "../components/Icon.jsx";
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionCard,
  Spinner,
  StatCard,
} from "../components/ui.jsx";
import { canViewReports, formatDate, openTaskPage } from "../utils.js";

const TABS = [
  { id: "execution", label: "Ijro intizomi", icon: "chart" },
  { id: "departments", label: "Bo‘limlar", icon: "building" },
  { id: "overdue", label: "Muddati o‘tgan", icon: "alert" },
];

function monthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
}

function monthEnd() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .slice(0, 10);
}

function rateTone(value) {
  if (value >= 80) return "approved";
  if (value >= 50) return "warn";
  return "danger";
}

export default function ReportsPage({ user }) {
  const [tab, setTab] = useState("execution");
  const [dateFrom, setDateFrom] = useState(monthStart);
  const [dateTo, setDateTo] = useState(monthEnd);
  const [flash, setFlash] = useState("");
  const [pageError, setPageError] = useState("");
  const [summarySaving, setSummarySaving] = useState(false);

  const canSeeReports = canViewReports(user.role);

  const overview = useApi("/reports/overview", { enabled: canSeeReports });
  const executionPath = useMemo(
    () => `/reports/execution${buildQuery({ date_from: dateFrom, date_to: dateTo })}`,
    [dateFrom, dateTo],
  );
  const execution = useApi(executionPath, {
    enabled: canSeeReports && tab === "execution",
  });
  const departments = useApi(
    `/reports/departments${buildQuery({ date_from: dateFrom, date_to: dateTo })}`,
    { enabled: canSeeReports && tab === "departments" },
  );
  const overdue = useApi("/reports/overdue?limit=100", {
    enabled: canSeeReports && tab === "overdue",
  });

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 5000);
    return () => clearTimeout(timer);
  }, [flash]);

  async function generateSummary() {
    const now = new Date();
    setSummarySaving(true);
    setPageError("");
    try {
      const result = await api("/reports/summary", {
        method: "POST",
        body: {
          year: now.getFullYear(),
          month: now.getMonth() + 1,
          department_id: null,
        },
      });
      setFlash(
        `Oylik hisobot hujjati yaratildi: ${result.title}${
          result.doc_number ? ` (№ ${result.doc_number})` : ""
        }. Hujjatlar bo‘limidan yuklab olishingiz mumkin.`,
      );
    } catch (error) {
      setPageError(error.message);
    } finally {
      setSummarySaving(false);
    }
  }

  if (!canSeeReports) {
    return (
      <>
        <PageHeader title="Hisobotlar" />
        <SectionCard>
          <EmptyState
            icon="shield"
            title="Ruxsat yo‘q"
            text="Hisobotlar faqat rahbar, koordinator va mas’ullar uchun ochiq."
          />
        </SectionCard>
      </>
    );
  }

  const stats = overview.data;
  const execRows = execution.data?.rows || [];
  const totals = execution.data?.totals;
  const deptRows = departments.data || [];
  const overdueRows = overdue.data || [];

  return (
    <>
      <PageHeader
        title="Hisobotlar"
        subtitle="Topshiriqlar ijrosi, bo‘limlar kesimi va kechikishlar bo‘yicha real tahlil."
        actions={
          <>
            <button
              type="button"
              className="secondary"
              disabled={summarySaving}
              onClick={generateSummary}
            >
              {summarySaving ? <Spinner size={15} /> : <Icon name="docs" size={15} />}
              Oylik hisobot yaratish
            </button>
            <button
              type="button"
              className="ghostbtn"
              onClick={() => {
                overview.reload();
                execution.reload();
                departments.reload();
                overdue.reload();
              }}
            >
              <Icon name="refresh" size={15} /> Yangilash
            </button>
          </>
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

      {overview.error && overview.error.status !== 403 ? (
        <ErrorState error={overview.error} onRetry={overview.reload} />
      ) : (
        <div className="stats">
          <StatCard
            label="Jami topshiriqlar"
            value={overview.loading ? "…" : stats?.tasks_total ?? 0}
            icon="tasks"
            tone="violet"
          />
          <StatCard
            label="Bajarilgan"
            value={overview.loading ? "…" : stats?.tasks_by_status?.approved ?? 0}
            icon="check"
            tone="green"
            hint={
              stats
                ? `Muddatida: ${stats.completion_rate_30d}% (30 kun)`
                : undefined
            }
          />
          <StatCard
            label="Muddati o‘tgan"
            value={overview.loading ? "…" : stats?.overdue ?? 0}
            icon="alert"
            tone="red"
          />
          <StatCard
            label="O‘rtacha ijro"
            value={
              overview.loading
                ? "…"
                : stats?.avg_completion_days != null
                  ? `${stats.avg_completion_days} kun`
                  : "—"
            }
            icon="clock"
            tone="amber"
            hint={stats ? `Bu hafta: ${stats.due_this_week} ta` : undefined}
          />
        </div>
      )}

      <div className="reporttabs" role="tablist" aria-label="Hisobot bo‘limlari">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            className={`reporttab ${tab === entry.id ? "active" : ""}`}
            onClick={() => setTab(entry.id)}
          >
            <Icon name={entry.icon} size={16} /> {entry.label}
          </button>
        ))}
      </div>

      {tab !== "overdue" && (
        <div className="filters">
          <label className="datefield">
            <span>Dan</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </label>
          <label className="datefield">
            <span>Gacha</span>
            <input
              type="date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="ghostbtn"
            onClick={() => {
              if (tab === "execution") execution.reload();
              else departments.reload();
            }}
          >
            <Icon name="filter" size={15} /> Qo‘llash
          </button>
        </div>
      )}

      {tab === "execution" && (
        <SectionCard
          title="Xodimlar bo‘yicha ijro intizomi"
          subtitle={
            execution.data
              ? `${formatDate(execution.data.date_from)} — ${formatDate(execution.data.date_to)}`
              : "Tanlangan davr"
          }
          actions={
            totals ? (
              <Badge tone={rateTone(totals.on_time_rate)}>
                Muddatida: {totals.on_time_rate}%
              </Badge>
            ) : null
          }
        >
          {execution.loading && <LoadingBlock />}
          {execution.error && (
            <ErrorState error={execution.error} onRetry={execution.reload} />
          )}
          {!execution.loading && !execution.error && (
            execRows.length ? (
              <div className="tablewrap">
                <table className="reporttable">
                  <thead>
                    <tr>
                      <th>Xodim</th>
                      <th>Bo‘lim</th>
                      <th className="num">Jami</th>
                      <th className="num">Bajarilgan</th>
                      <th className="num">Muddatida</th>
                      <th className="num">Kechikkan</th>
                      <th className="num">Jarayonda</th>
                      <th className="num">Muddati o‘tgan</th>
                      <th className="num">Muvaffaqiyat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {execRows.map((row) => (
                      <tr key={row.user_id}>
                        <td>
                          <span className="celluser">
                            <Avatar name={row.full_name} size={28} />
                            <b>{row.full_name}</b>
                          </span>
                        </td>
                        <td className="mutedcell">{row.department_name || "—"}</td>
                        <td className="num">{row.assigned}</td>
                        <td className="num">{row.completed}</td>
                        <td className="num good">{row.on_time}</td>
                        <td className="num bad">{row.late}</td>
                        <td className="num">{row.in_progress}</td>
                        <td className="num bad">{row.overdue}</td>
                        <td className="num">
                          {row.completed ? (
                            <Badge tone={rateTone(row.on_time_rate)}>
                              {row.on_time_rate}%
                            </Badge>
                          ) : (
                            <span className="mutedcell">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {totals && (
                      <tr className="totalrow">
                        <td>
                          <b>Jami</b>
                        </td>
                        <td />
                        <td className="num">{totals.assigned}</td>
                        <td className="num">{totals.completed}</td>
                        <td className="num good">{totals.on_time}</td>
                        <td className="num bad">{totals.late}</td>
                        <td className="num">{totals.in_progress}</td>
                        <td className="num bad">{totals.overdue}</td>
                        <td className="num">
                          <Badge tone={rateTone(totals.on_time_rate)}>
                            {totals.on_time_rate}%
                          </Badge>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon="chart"
                title="Tanlangan davrda ma’lumot yo‘q"
                text="Boshqa sana oralig‘ini tanlab ko‘ring."
              />
            )
          )}
        </SectionCard>
      )}

      {tab === "departments" && (
        <SectionCard
          title="Bo‘limlar kesimida ijro"
          subtitle={
            departments.data
              ? "Tanlangan davr bo‘yicha"
              : "Tanlangan davr"
          }
        >
          {departments.loading && <LoadingBlock />}
          {departments.error && (
            <ErrorState error={departments.error} onRetry={departments.reload} />
          )}
          {!departments.loading && !departments.error && (
            deptRows.length ? (
              <div className="tablewrap">
                <table className="reporttable">
                  <thead>
                    <tr>
                      <th>Bo‘lim</th>
                      <th className="num">Jami</th>
                      <th className="num">Bajarilgan</th>
                      <th className="num">Muddatida</th>
                      <th className="num">Kechikkan</th>
                      <th className="num">Muddati o‘tgan</th>
                      <th className="num">Muvaffaqiyat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deptRows.map((row) => (
                      <tr key={row.department_id || row.department_name}>
                        <td>
                          <b>{row.department_name || "Bo‘limsiz"}</b>
                        </td>
                        <td className="num">{row.assigned}</td>
                        <td className="num">{row.completed}</td>
                        <td className="num good">{row.on_time}</td>
                        <td className="num bad">{row.late}</td>
                        <td className="num bad">{row.overdue}</td>
                        <td className="num">
                          {row.completed ? (
                            <Badge tone={rateTone(row.on_time_rate)}>
                              {row.on_time_rate}%
                            </Badge>
                          ) : (
                            <span className="mutedcell">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon="building"
                title="Bo‘limlar bo‘yicha ma’lumot yo‘q"
                text="Tanlangan davrda topshiriqlar mavjud emas."
              />
            )
          )}
        </SectionCard>
      )}

      {tab === "overdue" && (
        <SectionCard
          title="Muddati o‘tgan topshiriqlar"
          subtitle="Zudlik bilan e’tibor talab qiladigan ishlar"
          actions={
            overdueRows.length ? (
              <Badge tone="danger">{overdueRows.length} ta</Badge>
            ) : null
          }
        >
          {overdue.loading && <LoadingBlock />}
          {overdue.error && <ErrorState error={overdue.error} onRetry={overdue.reload} />}
          {!overdue.loading && !overdue.error && (
            overdueRows.length ? (
              <div className="overduelist">
                {overdueRows.map((row) => (
                  <button
                    type="button"
                    className="overduerow"
                    key={row.task_id}
                    onClick={() => openTaskPage(row.task_id)}
                  >
                    <span className="overdueicon">
                      <Icon name="alert" size={16} />
                    </span>
                    <span className="overduemain">
                      <b>{row.title}</b>
                      <small>
                        {row.department_name || "Bo‘limsiz"}
                        {row.assignees?.length
                          ? ` · ${row.assignees.join(", ")}`
                          : ""}
                      </small>
                    </span>
                    <span className="overduemeta">
                      <Badge tone="danger">{row.days_late} kun kechikdi</Badge>
                      <small>{formatDate(row.due_date)}</small>
                      <Icon name="chevronRight" size={15} />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="check"
                title="Muddati o‘tgan topshiriq yo‘q"
                text="Barcha topshiriqlar nazoratda."
              />
            )
          )}
        </SectionCard>
      )}
    </>
  );
}
