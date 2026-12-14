import React, { useEffect, useState } from "react";
import { apiBlob, downloadFile, openFile } from "../api";
import { Icon } from "./Icon.jsx";
import { Spinner } from "./ui.jsx";
import { formatDateTime } from "../utils.js";

function humanSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentPreview({ attachment, onDelete, deleting = false }) {
  const file = attachment.file;
  const isImage = Boolean(file?.mime_type?.startsWith("image/"));
  const [url, setUrl] = useState(null);
  const [previewError, setPreviewError] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!isImage || !file?.id) {
      setUrl(null);
      return undefined;
    }
    let alive = true;
    let objectUrl = null;
    apiBlob(`/files/${file.id}/content`)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (alive) setPreviewError(true);
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file?.id, isImage]);

  useEffect(() => {
    if (!viewerOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setViewerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerOpen]);

  async function openPreview() {
    if (!file?.id) return;
    setOpening(true);
    try {
      await openFile(file.id, file.filename);
    } catch {
      setPreviewError(true);
    } finally {
      setOpening(false);
    }
  }

  if (!file) return null;

  return (
    <div className="attachmentcard">
      {isImage && url ? (
        <button
          type="button"
          className="attachmentthumb zoomable"
          onClick={() => setViewerOpen(true)}
          aria-label="Rasmni katta ko‘rish"
        >
          <img src={url} alt={file.filename} />
          <span className="zoomhint">
            <Icon name="eye" size={14} />
          </span>
        </button>
      ) : (
        <div className="attachmentthumb">
          <span className="attachicon">
            <Icon name={isImage ? "image" : "docs"} size={20} />
          </span>
          {isImage && !url && !previewError && <Spinner size={13} />}
        </div>
      )}

      <div className="attachmeta">
        <b title={file.filename}>{file.filename}</b>
        <small>
          {attachment.note ? `${attachment.note} · ` : ""}
          {humanSize(file.size_bytes)}
          {attachment.created_at ? ` · ${formatDateTime(attachment.created_at)}` : ""}
        </small>
        {isImage && previewError && (
          <small className="muted">Rasmni oldindan ko‘rish imkoni yo‘q.</small>
        )}
      </div>

      <div className="attachactions">
        <button
          type="button"
          className="ghostbtn"
          onClick={openPreview}
          disabled={opening}
          aria-label="Faylni ochish"
          title="Faylni ochish"
        >
          {opening ? <Spinner size={13} /> : <Icon name="eye" size={15} />}
        </button>
        <button
          type="button"
          className="ghostbtn"
          onClick={() => downloadFile(file.id, file.filename)}
          aria-label="Faylni yuklab olish"
          title="Yuklab olish"
        >
          <Icon name="download" size={14} />
        </button>
        {onDelete && (
          <button
            type="button"
            className="ghostbtn danger"
            onClick={() => onDelete(attachment)}
            disabled={deleting}
            aria-label="Faylni o‘chirish"
          >
            {deleting ? <Spinner size={13} /> : <Icon name="trash" size={14} />}
          </button>
        )}
      </div>

      {viewerOpen && url && (
        <div
          className="photoviewer"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) setViewerOpen(false);
          }}
        >
          <div className="photoviewer-bar">
            <span>{file.filename}</span>
            <div>
              <button
                type="button"
                className="ghostbtn"
                onClick={() => downloadFile(file.id, file.filename)}
                aria-label="Yuklab olish"
              >
                <Icon name="download" size={16} />
              </button>
              <button
                type="button"
                className="ghostbtn"
                onClick={() => setViewerOpen(false)}
                aria-label="Yopish"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
          </div>
          <img src={url} alt={file.filename} />
        </div>
      )}
    </div>
  );
}
