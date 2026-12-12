import React, { useEffect, useRef } from "react";
import { Icon } from "./Icon.jsx";
import { useBodyLock } from "../hooks.js";
import { initials, priorityMeta, reportStateMeta, statusMeta } from "../utils.js";

export function Spinner({ size = 18, className = "" }) {
  return (
    <span
      className={`spinner ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function Badge({ tone = "muted", children, className = "" }) {
  return <span className={`badge tone-${tone} ${className}`}>{children}</span>;
}

export function StatusBadge({ status }) {
  const meta = statusMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function PriorityBadge({ priority }) {
  const meta = priorityMeta(priority);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function ReportLight({ state, label = false }) {
  const meta = reportStateMeta(state);
  return (
    <span className={`reportlight ${label ? "withlabel" : ""}`} title={meta.label}>
      <i className={`lightdot light-${state || "pending"}`} aria-hidden="true" />
      {label && <span>{meta.label}</span>}
    </span>
  );
}

const AVATAR_TONES = ["violet", "blue", "green", "amber", "pink", "teal"];

export function Avatar({ name, size = 38, className = "" }) {
  const seed = name
    ? [...name].reduce((total, char) => total + char.charCodeAt(0), 0)
    : 0;
  const tone = AVATAR_TONES[seed % AVATAR_TONES.length];
  return (
    <span
      className={`avatar tone-${tone} ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.34) }}
      title={name || ""}
    >
      {initials(name)}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="pageactions">{actions}</div>}
    </div>
  );
}

export function SectionCard({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <div className="panelhead">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="panelsub">{subtitle}</p>}
          </div>
          {actions && <div className="panelactions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, icon, tone = "violet", hint }) {
  return (
    <div className="stat">
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        {hint && <span className="stathint">{hint}</span>}
      </div>
      <div className={`staticon tone-${tone}`}>
        <Icon name={icon} size={19} />
      </div>
    </div>
  );
}

export function EmptyState({ icon = "inbox", title = "Ma’lumot yo‘q", text, action }) {
  return (
    <div className="state">
      <span className="stateicon">
        <Icon name={icon} size={26} />
      </span>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state error">
      <span className="stateicon">
        <Icon name="alert" size={26} />
      </span>
      <strong>Ma’lumotni yuklab bo‘lmadi</strong>
      <p>{error?.message || "Noma’lum xatolik"}</p>
      {onRetry && (
        <button type="button" className="secondary" onClick={onRetry}>
          <Icon name="refresh" size={15} /> Qayta urinish
        </button>
      )}
    </div>
  );
}

export function LoadingBlock({ label = "Yuklanmoqda..." }) {
  return (
    <div className="state loading">
      <Spinner size={24} />
      <span>{label}</span>
    </div>
  );
}

export function Field({ label, htmlFor, hint, error, children, className = "" }) {
  return (
    <div className={`formrow ${className}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && !error && <span className="fieldhint">{hint}</span>}
      {error && <span className="fielderror">{error}</span>}
    </div>
  );
}

export function Modal({
  open = true,
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
}) {
  useBodyLock(open);
  const modalRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    if (
      modalRef.current &&
      !modalRef.current.contains(document.activeElement)
    ) {
      modalRef.current.focus();
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") onCloseRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previous instanceof HTMLElement) previous.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        ref={modalRef}
      >
        <div className="modalhead">
          <div>
            <h3 id="modal-title">{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="close" aria-label="Yopish" onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="modalbody">{children}</div>
        {footer && <div className="modalactions">{footer}</div>}
      </div>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return (
      <p className="pagination-summary">
        Jami: <b>{total}</b>
      </p>
    );
  }
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="pagination">
      <span>
        {from}–{to} / {total}
      </span>
      <div>
        <button
          type="button"
          className="ghostbtn"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Oldingi
        </button>
        <span className="pageno">
          {page} / {pages}
        </span>
        <button
          type="button"
          className="ghostbtn"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Keyingi
        </button>
      </div>
    </div>
  );
}

export function DataRow({ children, onClick, className = "" }) {
  if (!onClick) return <div className={`datarow ${className}`}>{children}</div>;
  return (
    <button type="button" className={`datarow clickable ${className}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function MetaItem({ icon, label, children }) {
  return (
    <div className="metaitem">
      <span className="metaicon">
        <Icon name={icon} size={15} />
      </span>
      <div>
        <small>{label}</small>
        <b>{children}</b>
      </div>
    </div>
  );
}
