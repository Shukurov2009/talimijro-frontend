import React, { useEffect, useState } from "react";
import { apiBlob, downloadFile } from "../api";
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

  if (!file) return null;

  return (
    <div className="attachmentcard">
      <div className="attachmentthumb">
        {isImage && url ? (
          <img src={url} alt={file.filename} />
        ) : (
          <span className="attachicon">
            <Icon name={isImage ? "file" : "docs"} size={20} />
          </span>
        )}
      </div>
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
          onClick={() => downloadFile(file.id, file.filename)}
          aria-label="Faylni yuklab olish"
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
    </div>
  );
}
