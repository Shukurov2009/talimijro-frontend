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
  const isVideo = Boolean(file?.mime_type?.startsWith("video/"));
  const isMedia = isImage || isVideo;
  const [url, setUrl] = useState(null);
  const [previewError, setPreviewError] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!isMedia || !file?.id) {
      setUrl(null);
      return undefined;
    }
    let alive = true;
    let objectUrl = null;
    setPreviewError(false);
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
  }, [file?.id, isMedia]);

  useEffect(() => {
    if (!viewerOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setViewerOpen(false);
    };
    // Keep the page behind the full-screen viewer from scrolling on phones.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [viewerOpen]);

  async function openPreview() {
    if (!file?.id) return;
    if (isMedia && url) {
      setViewerOpen(true);
      return;
    }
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
    <div className={`attachmentcard${isMedia ? " media" : ""}`}>
      {isMedia && url ? (
        <button
          type="button"
          className="attachmentthumb zoomable"
          onClick={() => setViewerOpen(true)}
          aria-label={isVideo ? "Videoni ko‘rish" : "Rasmni katta ko‘rish"}
        >
          {isVideo ? (
            <video src={url} muted playsInline preload="metadata" />
          ) : (
            <img src={url} alt={file.filename} />
          )}
          <span className="zoomhint">
            <Icon name={isVideo ? "play" : "eye"} size={14} />
          </span>
        </button>
      ) : (
        <div className="attachmentthumb">
          <span className="attachicon">
            <Icon name={isImage || isVideo ? "image" : "docs"} size={20} />
          </span>
          {isMedia && !url && !previewError && <Spinner size={13} />}
        </div>
      )}

      <div className="attachmeta">
        <b title={file.filename}>{file.filename}</b>
        <small>
          {attachment.note ? `${attachment.note} · ` : ""}
          {humanSize(file.size_bytes)}
          {attachment.created_at ? ` · ${formatDateTime(attachment.created_at)}` : ""}
        </small>
        {isMedia && previewError && (
          <small className="muted">
            {isVideo ? "Videoni oldindan ko‘rish imkoni yo‘q." : "Rasmni oldindan ko‘rish imkoni yo‘q."}
          </small>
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
        <div className="photoviewer" role="dialog" aria-modal="true">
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
          <div
            className="photoviewer-stage"
            onClick={(event) => {
              if (event.target === event.currentTarget) setViewerOpen(false);
            }}
          >
            {isVideo ? (
              <video src={url} controls autoPlay playsInline />
            ) : (
              <img src={url} alt={file.filename} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
