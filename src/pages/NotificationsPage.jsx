import React, { useEffect, useState } from "react";
import { useApi } from "../hooks.js";
import { useNotifications } from "../notifications.jsx";
import { Icon } from "../components/Icon.jsx";
import { NotificationRow } from "../components/NotificationRow.jsx";
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionCard,
} from "../components/ui.jsx";
import { openTaskPage } from "../utils.js";

const PAGE_SIZE = 50;

export default function NotificationsPage({ go }) {
  const {
    unread,
    version,
    poll,
    markRead,
    markAllRead,
    removeNotification,
    testSound,
    soundEnabled,
  } = useNotifications();
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState("");
  const [pageError, setPageError] = useState("");

  const list = useApi(
    `/notifications?page_size=${PAGE_SIZE}${
      filter === "unread" ? "&unread_only=true" : ""
    }`,
    { deps: [version, filter] },
  );

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 4000);
    return () => clearTimeout(timer);
  }, [flash]);

  async function handleOpen(notification) {
    try {
      if (!notification.is_read) await markRead(notification);
    } catch {
      /* marking read is best-effort */
    }
    if (notification.entity_type === "task" && notification.entity_id) {
      openTaskPage(notification.entity_id);
    }
  }

  async function handleReadAll() {
    setBusy(true);
    setPageError("");
    try {
      await markAllRead();
      setFlash("Barcha bildirishnomalar o‘qilgan deb belgilandi.");
    } catch (error) {
      setPageError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(notification) {
    setPageError("");
    try {
      await removeNotification(notification);
    } catch (error) {
      setPageError(error.message);
    }
  }

  function handleRefresh() {
    list.reload();
    poll();
  }

  const items = list.data?.items || [];
  const total = list.data?.total || 0;

  return (
    <>
      <PageHeader
        title="Bildirishnomalar"
        subtitle="Topshiriqlar, muddatlar va ovozli eslatmalar haqida xabarlar."
        actions={
          <>
            <button type="button" className="secondary" onClick={testSound}>
              <Icon name="sound" size={15} /> Ovozni sinash
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || unread === 0}
              onClick={handleReadAll}
            >
              <Icon name="check" size={16} /> Hammasini o‘qilgan qilish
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

      <div className="filters">
        <div className="segmented" role="group" aria-label="Filtr">
          <button
            type="button"
            className={filter === "all" ? "active" : ""}
            onClick={() => setFilter("all")}
          >
            Barchasi
          </button>
          <button
            type="button"
            className={filter === "unread" ? "active" : ""}
            onClick={() => setFilter("unread")}
          >
            O‘qilmagan {unread > 0 && <Badge tone="danger">{unread}</Badge>}
          </button>
        </div>
        <span className={`soundstate ${soundEnabled ? "on" : "off"}`}>
          <Icon name={soundEnabled ? "sound" : "mic"} size={15} />
          {soundEnabled ? "Ovoz yoqilgan" : "Ovoz o‘chirilgan"}
        </span>
        <button type="button" className="ghostbtn" onClick={handleRefresh}>
          <Icon name="refresh" size={15} /> Yangilash
        </button>
      </div>

      <SectionCard
        title="Bildirishnomalar ro‘yxati"
        subtitle={`Jami: ${total} ta`}
        actions={
          unread > 0 ? <Badge tone="danger">{unread} o‘qilmagan</Badge> : null
        }
      >
        {list.loading && <LoadingBlock />}
        {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
        {!list.loading && !list.error && (
          items.length ? (
            <div className="notiflist">
              {items.map((item) => (
                <NotificationRow
                  key={item.id}
                  notification={item}
                  onClick={() => handleOpen(item)}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="bell"
              title={filter === "unread" ? "O‘qilmagan xabar yo‘q" : "Bildirishnoma yo‘q"}
              text={
                filter === "unread"
                  ? "Barcha xabarlar o‘qilgan. Yangi xabarlar shu yerda paydo bo‘ladi."
                  : "Topshiriq biriktirilganda yoki eslatma vaqti kelganda xabar keladi."
              }
              action={
                <button type="button" className="secondary" onClick={() => go("tasks")}>
                  <Icon name="tasks" size={15} /> Topshiriqlarga o‘tish
                </button>
              }
            />
          )
        )}
      </SectionCard>
    </>
  );
}
