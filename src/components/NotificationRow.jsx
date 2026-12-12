import React from "react";
import { Icon } from "./Icon.jsx";
import { formatRelative, notificationMeta } from "../utils.js";

export function NotificationRow({ notification, onClick, onDelete }) {
  const meta = notificationMeta(notification.type);
  return (
    <div className={`notifrow ${notification.is_read ? "read" : "unread"}`}>
      <span className={`notificon tone-${meta.tone}`}>
        <Icon name={meta.icon} size={16} />
      </span>
      <button type="button" className="notifbody" onClick={onClick}>
        <b>
          {notification.title}
          {!notification.is_read && <i className="unreaddot" aria-label="O‘qilmagan" />}
        </b>
        {notification.body && <span>{notification.body}</span>}
        <small>
          {meta.label} · {formatRelative(notification.created_at)}
        </small>
      </button>
      {onDelete && (
        <button
          type="button"
          className="notifdel"
          aria-label="Bildirishnomani o‘chirish"
          onClick={() => onDelete(notification)}
        >
          <Icon name="trash" size={14} />
        </button>
      )}
    </div>
  );
}
