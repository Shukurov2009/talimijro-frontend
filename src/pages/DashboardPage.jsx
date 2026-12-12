import React from "react";
import { useApi } from "../hooks.js";
import { useNotifications } from "../notifications.jsx";
import { Icon } from "../components/Icon.jsx";
import { TaskRow } from "../components/TaskRow.jsx";
import { NotificationRow } from "../components/NotificationRow.jsx";
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  SectionCard,
  StatCard,
} from "../components/ui.jsx";
import { canManage, canViewReports, isStaff, openTaskPage } from "../utils.js";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return "Xayrli tun";
  if (hour < 12) return "Xayrli tong";
  if (hour < 18) return "Xayrli kun";
  return "Xayrli oqshom";
}

export default function DashboardPage({ user, onNewTask, go }) {
  const canCreate = canManage(user.role);
  const canSeeOverview = canViewReports(user.role);
  const isExecutor = !isStaff(user.role);
  const { unread, soundEnabled, version } = useNotifications();

  const stats = useApi("/tasks/stats");
  const overview = useApi("/reports/overview", { enabled: canSeeOverview });
  const recent = useApi("/tasks?page_size=5&sort=created_at&order=desc");
  const overdue = useApi("/tasks?overdue=true&page_size=5", { enabled: !isExecutor });
  const myTasks = useApi("/tasks?mine=true&page_size=6&sort=due_date&order=asc", {
    enabled: isExecutor,
  });
  const notifications = useApi("/notifications?page_size=4", { deps: [version] });

  const counts = stats.data || {};
  const firstName = user.full_name?.split(" ")[0] || "foydalanuvchi";
  const staffOverview = overview.data;

  return (
    <>
      <div className="welcome">
        <div>
          <div className="eyebrow">TUMAN TA’LIM BOSHQARUV PANELI</div>
          <h1>
            {greeting()}, {firstName} 👋
          </h1>
          <p>
            Bugungi topshiriqlar, muddatlar va jamoa faoliyati bir joyda.
            {soundEnabled ? " Ovozli eslatmalar yoqilgan." : " Ovozli eslatmalar o‘chirilgan."}
          </p>
        </div>
        {canCreate && (
          <button type="button" className="primary" onClick={onNewTask}>
            <Icon name="plus" size={16} /> Yangi topshiriq
          </button>
        )}
      </div>

      {stats.error ? (
        <ErrorState error={stats.error} onRetry={stats.reload} />
      ) : (
        <div className="stats">
          <StatCard
            label="Jami topshiriqlar"
            value={stats.loading ? "…" : counts.total ?? 0}
            icon="tasks"
            tone="violet"
          />
          <StatCard
            label="Jarayonda"
            value={
              stats.loading
                ? "…"
                : (counts.in_progress || 0) + (counts.submitted || 0) + (counts.rework || 0)
            }
            icon="clock"
            tone="amber"
            hint={staffOverview ? `Bugun: ${staffOverview.due_today}` : undefined}
          />
          <StatCard
            label="Muddati o‘tgan"
            value={stats.loading ? "…" : counts.overdue ?? 0}
            icon="alert"
            tone="red"
          />
          <StatCard
            label="Bajarilgan"
            value={stats.loading ? "…" : counts.approved ?? 0}
            icon="check"
            tone="green"
            hint={staffOverview ? `30 kunlik: ${staffOverview.completion_rate_30d}%` : undefined}
          />
        </div>
      )}

      <div className="columns">
        <div>
          <SectionCard
            title="So‘nggi topshiriqlar"
            subtitle="Yangi yaratilgan topshiriqlar"
            actions={
              <button type="button" className="linkbtn" onClick={() => go("tasks")}>
                Barchasi <Icon name="arrowRight" size={13} />
              </button>
            }
          >
            {recent.loading && <LoadingBlock />}
            {recent.error && <ErrorState error={recent.error} onRetry={recent.reload} />}
            {!recent.loading && !recent.error && (
              (recent.data?.items || []).length ? (
                <div className="tasklist">
                  {recent.data.items.map((task) => (
                    <TaskRow key={task.id} task={task} onClick={() => openTaskPage(task.id)} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="tasks"
                  title="Hozircha topshiriq yo‘q"
                  text="Birinchi topshiriqni yaratib, ijro nazoratini boshlang."
                />
              )
            )}
          </SectionCard>

          {!isExecutor && (
            <SectionCard
              title="Muddati o‘tgan topshiriqlar"
              subtitle="Zudlik bilan e’tibor talab qiladi"
              actions={
                overdue.data?.total ? (
                  <Badge tone="danger">{overdue.data.total} ta</Badge>
                ) : null
              }
            >
              {overdue.loading && <LoadingBlock />}
              {overdue.error && <ErrorState error={overdue.error} onRetry={overdue.reload} />}
              {!overdue.loading && !overdue.error && (
                (overdue.data?.items || []).length ? (
                  <div className="tasklist">
                    {overdue.data.items.map((task) => (
                      <TaskRow key={task.id} task={task} onClick={() => openTaskPage(task.id)} />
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

          {isExecutor && (
            <SectionCard
              title="Menga biriktirilgan topshiriqlar"
              actions={
                <button type="button" className="linkbtn" onClick={() => go("tasks")}>
                  Barchasi <Icon name="arrowRight" size={13} />
                </button>
              }
            >
              {myTasks.loading && <LoadingBlock />}
              {myTasks.error && <ErrorState error={myTasks.error} onRetry={myTasks.reload} />}
              {!myTasks.loading && !myTasks.error && (
                (myTasks.data?.items || []).length ? (
                  <div className="tasklist">
                    {myTasks.data.items.map((task) => (
                      <TaskRow key={task.id} task={task} onClick={() => openTaskPage(task.id)} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="inbox"
                    title="Sizga topshiriq biriktirilmagan"
                    text="Yangi topshiriqlar shu yerda ko‘rinadi."
                  />
                )
              )}
            </SectionCard>
          )}
        </div>

        <div>
          <SectionCard
            title="Bildirishnomalar"
            actions={
              <button type="button" className="linkbtn" onClick={() => go("notifications")}>
                Barchasi <Icon name="arrowRight" size={13} />
              </button>
            }
          >
            {notifications.loading && <LoadingBlock />}
            {notifications.error && (
              <ErrorState error={notifications.error} onRetry={notifications.reload} />
            )}
            {!notifications.loading && !notifications.error && (
              (notifications.data?.items || []).length ? (
                <div className="notiflist">
                  {notifications.data.items.map((item) => (
                    <NotificationRow
                      key={item.id}
                      notification={item}
                      onClick={() => go("notifications")}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="bell"
                  title="Bildirishnoma yo‘q"
                  text="Muhim yangilanishlar shu yerda paydo bo‘ladi."
                />
              )
            )}
            <div className={`soundstate ${soundEnabled ? "on" : "off"}`}>
              <Icon name={soundEnabled ? "sound" : "mic"} size={15} />
              {soundEnabled ? "Ovozli eslatmalar faol" : "Ovozli eslatmalar o‘chirilgan"}
              {unread > 0 && <Badge tone="danger">{unread} yangi</Badge>}
            </div>
          </SectionCard>

          {canSeeOverview && (
            <SectionCard title="Tashkilot ko‘rsatkichlari" subtitle="Real vaqtdagi holat">
              {overview.loading && <LoadingBlock />}
              {overview.error && overview.error.status !== 403 && (
                <ErrorState error={overview.error} onRetry={overview.reload} />
              )}
              {staffOverview && (
                <>
                  <div className="minigrid">
                    <div>
                      <b>{staffOverview.users_total}</b>
                      <small>Xodimlar</small>
                    </div>
                    <div>
                      <b>{staffOverview.departments_total}</b>
                      <small>Bo‘limlar</small>
                    </div>
                    <div>
                      <b>{staffOverview.documents_total}</b>
                      <small>Hujjatlar</small>
                    </div>
                    <div>
                      <b>{staffOverview.plans_total}</b>
                      <small>Rejalar</small>
                    </div>
                  </div>
                  <div className="progressmeta">
                    <span>30 kunlik bajarilish darajasi</span>
                    <b>{staffOverview.completion_rate_30d}%</b>
                  </div>
                  <div className="progressbar">
                    <i style={{ width: `${Math.min(100, staffOverview.completion_rate_30d)}%` }} />
                  </div>
                  <div className="overviewfoot">
                    <span>
                      <Icon name="calendar" size={14} /> Bu hafta: {staffOverview.due_this_week} ta
                    </span>
                    <span>
                      <Icon name="alert" size={14} /> Kechikkan: {staffOverview.overdue} ta
                    </span>
                    {staffOverview.avg_completion_days != null && (
                      <span>
                        <Icon name="clock" size={14} /> O‘rtacha: {staffOverview.avg_completion_days} kun
                      </span>
                    )}
                  </div>
                </>
              )}
            </SectionCard>
          )}

          {!canSeeOverview && (
            <SectionCard title="Tezkor amallar">
              <div className="quicklinks">
                <button type="button" className="quicklink" onClick={() => go("tasks")}>
                  <Icon name="tasks" size={17} />
                  <span>
                    <b>Topshiriqlar</b>
                    <small>Ijro holatini ko‘rish</small>
                  </span>
                </button>
                <button type="button" className="quicklink" onClick={() => go("notifications")}>
                  <Icon name="bell" size={17} />
                  <span>
                    <b>Bildirishnomalar</b>
                    <small>Eslatmalarni tekshirish</small>
                  </span>
                </button>
                <button type="button" className="quicklink" onClick={() => go("settings")}>
                  <Icon name="sound" size={17} />
                  <span>
                    <b>Ovoz sozlamasi</b>
                    <small>Eslatma ovozini sinash</small>
                  </span>
                </button>
              </div>
            </SectionCard>
          )}
        </div>
      </div>
    </>
  );
}
