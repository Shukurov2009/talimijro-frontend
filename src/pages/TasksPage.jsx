import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, buildQuery } from "../api";
import { useApi, useDebounced } from "../hooks.js";
import { Icon } from "../components/Icon.jsx";
import { TaskRow } from "../components/TaskRow.jsx";
import { AttachmentPreview } from "../components/AttachmentPreview.jsx";
import AssigneePicker from "../components/AssigneePicker.jsx";
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  Field,
  LoadingBlock,
  MetaItem,
  Modal,
  PageHeader,
  Pagination,
  PriorityBadge,
  ReportLight,
  SectionCard,
  Spinner,
  StatusBadge,
} from "../components/ui.jsx";
import {
  PRIORITY_META,
  STATUS_META,
  canManage,
  deadlineText,
  dueTone,
  formatDateTime,
  fromDateTimeInput,
  toDateTimeInput,
} from "../utils.js";
import { reportPlatform } from "../pwa.js";

const PAGE_SIZE = 15;

const TRANSITIONS = {
  new: ["in_progress", "cancelled"],
  in_progress: ["submitted", "cancelled"],
  submitted: ["approved", "rework"],
  rework: ["in_progress", "submitted", "cancelled"],
  approved: ["in_progress"],
  cancelled: ["new", "in_progress"],
};

const ACTION_META = {
  in_progress: { label: "Boshlash", icon: "play", hint: "Topshiriq jarayonda deb belgilanadi." },
  submitted: { label: "Tasdiqlashga yuborish", icon: "send", hint: "Rahbar tasdiqlashi uchun yuboriladi." },
  approved: { label: "Tasdiqlash", icon: "check", hint: "Topshiriq bajarilgan deb qabul qilinadi." },
  rework: { label: "Qayta ishlashga qaytarish", icon: "refresh", hint: "Izohda nima tuzatilishi kerakligini yozing." },
  cancelled: { label: "Bekor qilish", icon: "close", hint: "Topshiriq bekor qilinadi." },
  new: { label: "Qayta ochish", icon: "refresh", hint: "Topshiriq yangi holatga qaytariladi." },
};

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp|heic|heif|tiff?)$/i;
const DOCUMENT_EXT_RE = /\.(pdf|docx?|xlsx?|pptx?)$/i;
const DOCUMENT_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

// Phones report with a photo + written summary; desktops must also attach an
// Office/PDF file. Keep in sync with backend `validate_report_attachments`.
const PHONE_COMMENT_MIN_CHARS = 10;

function isImageFile(nameOrFile, mimeType) {
  if (nameOrFile instanceof File) {
    return (
      (nameOrFile.type || "").startsWith("image/") ||
      IMAGE_EXT_RE.test(nameOrFile.name)
    );
  }
  return (
    (mimeType || "").toLowerCase().startsWith("image/") ||
    IMAGE_EXT_RE.test(nameOrFile || "")
  );
}

// Vercel functions accept ~4.5 MB per request, so phone photos are shrunk
// before upload. Documents are left untouched.
const MAX_UPLOAD_BYTES = 3.4 * 1024 * 1024;

async function compressImage(file) {
  if (!isImageFile(file) || file.size <= MAX_UPLOAD_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    let quality = 0.85;
    let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    while (blob && blob.size > MAX_UPLOAD_BYTES && quality > 0.45) {
      quality -= 0.1;
      blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    }
    if (!blob || blob.size >= file.size) return file;
    const name = `${file.name.replace(/\.[^.]+$/, "")}.jpg`;
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
}

function isDocumentFile(nameOrFile, mimeType) {
  if (nameOrFile instanceof File) {
    const mime = (nameOrFile.type || "").toLowerCase();
    return DOCUMENT_MIMES.has(mime) || DOCUMENT_EXT_RE.test(nameOrFile.name);
  }
  const mime = (mimeType || "").toLowerCase().split(";")[0].trim();
  return DOCUMENT_MIMES.has(mime) || DOCUMENT_EXT_RE.test(nameOrFile || "");
}

function allowedTransitions(task, user) {
  if (!task) return [];
  const manager = canManage(user.role);
  const creator = task.created_by?.id === user.id;
  const assignee = (task.assignees || []).some((link) => link.user?.id === user.id);
  return (TRANSITIONS[task.status] || []).filter((target) => {
    if (target === "approved" || target === "rework") return manager;
    if (target === "cancelled") return manager || creator;
    if (target === "new") return manager;
    return manager || creator || assignee;
  });
}

function emptyForm(user) {
  return {
    title: "",
    description: "",
    priority: "current",
    department_id: user.department_id || "",
    due_at: "",
    assignee_ids: [],
    requires_evidence: false,
  };
}

export default function TasksPage({ user, openNewSignal, onNewSignalHandled }) {
  const manager = canManage(user.role);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query);
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [extraAssignees, setExtraAssignees] = useState([]);
  const [form, setForm] = useState(() => emptyForm(user));
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [action, setAction] = useState(null);
  const [actionComment, setActionComment] = useState("");
  const [actionSaving, setActionSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [commentSaving, setCommentSaving] = useState(false);
  const [actionFiles, setActionFiles] = useState([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [imageInputKey, setImageInputKey] = useState(0);
  const [documentInputKey, setDocumentInputKey] = useState(0);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);
  const imageInputRef = useRef(null);
  const documentInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const [flash, setFlash] = useState("");
  const [pageError, setPageError] = useState("");

  const listPath = useMemo(
    () =>
      `/tasks${buildQuery({
        page,
        page_size: PAGE_SIZE,
        q: debouncedQuery,
        status: status === "all" ? undefined : status,
        priority: priority === "all" ? undefined : priority,
        mine: mine ? true : undefined,
        sort: "due_date",
        order: "asc",
      })}`,
    [page, debouncedQuery, status, priority, mine],
  );
  const list = useApi(listPath);

  const departments = useApi("/departments", { enabled: formOpen });
  const assignable = useApi("/users/assignable?page_size=1000", { enabled: formOpen });

  const assigneePeople = useMemo(() => {
    const base = assignable.data?.items || [];
    const known = new Set(base.map((person) => person.id));
    const extras = extraAssignees.filter((person) => person && !known.has(person.id));
    return [...base, ...extras];
  }, [assignable.data, extraAssignees]);

  const actionBundle = useMemo(() => {
    const existing = action?.task?.attachments || [];
    const existingImages = existing.filter((item) =>
      isImageFile(item.file?.filename, item.file?.mime_type),
    ).length;
    const existingDocuments = existing.filter((item) =>
      isDocumentFile(item.file?.filename, item.file?.mime_type),
    ).length;
    const newImages = actionFiles.filter((file) => isImageFile(file)).length;
    const newDocuments = actionFiles.filter((file) => isDocumentFile(file)).length;
    return {
      images: existingImages + newImages,
      documents: existingDocuments + newDocuments,
      existingImages,
      existingDocuments,
    };
  }, [action, actionFiles]);

  const phoneReport = reportPlatform() === "mobile";
  const reportTextLength = actionComment.trim().length;
  const reportReady =
    actionBundle.images > 0 &&
    (phoneReport
      ? reportTextLength >= PHONE_COMMENT_MIN_CHARS
      : actionBundle.documents > 0);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, status, priority, mine]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 4000);
    return () => clearTimeout(timer);
  }, [flash]);

  useEffect(() => {
    if (openNewSignal > 0) {
      if (manager) openCreate();
      onNewSignalHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewSignal]);

  useEffect(() => {
    let taskId = null;
    try {
      taskId = sessionStorage.getItem("talimijro.openTask");
      if (taskId) sessionStorage.removeItem("talimijro.openTask");
    } catch {
      taskId = null;
    }
    if (taskId) setDetailId(taskId);
  }, []);

  useEffect(() => {
    const onOpen = (event) => {
      if (event.detail) setDetailId(event.detail);
    };
    window.addEventListener("talimijro:opentask", onOpen);
    return () => window.removeEventListener("talimijro:opentask", onOpen);
  }, []);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      setCommentText("");
      setUploadFiles([]);
      setUploadError("");
      return undefined;
    }
    let alive = true;
    setDetailLoading(true);
    api(`/tasks/${detailId}`)
      .then((data) => {
        if (alive) setDetail(data);
      })
      .catch((error) => {
        if (alive) setPageError(error.message);
      })
      .finally(() => {
        if (alive) setDetailLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [detailId]);

  function openCreate() {
    setEditing(null);
    setExtraAssignees([]);
    setForm(emptyForm(user));
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(task) {
    setDetailId(null);
    setDetail(null);
    setEditing(task);
    setExtraAssignees(
      (task.assignees || []).map((link) => link.user).filter(Boolean),
    );
    setForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      department_id: task.department_id || "",
      due_at: toDateTimeInput(
        task.due_at || (task.due_date ? `${task.due_date}T18:59:00` : ""),
      ),
      assignee_ids: (task.assignees || []).map((link) => link.user?.id).filter(Boolean),
      requires_evidence: Boolean(task.requires_evidence),
    });
    setFormError("");
    setFormOpen(true);
  }

  async function submitForm(event) {
    event.preventDefault();
    if (form.title.trim().length < 3) {
      setFormError("Topshiriq nomi kamida 3 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    if (!form.due_at) {
      setFormError("Bajarish muddatini (sana va vaqt) tanlang.");
      return;
    }
    setFormSaving(true);
    setFormError("");
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      priority: form.priority,
      department_id: form.department_id || null,
      due_at: fromDateTimeInput(form.due_at),
      assignee_ids: form.assignee_ids,
      lead_assignee_id: form.assignee_ids[0] || null,
      requires_evidence: form.requires_evidence,
    };
    try {
      const saved = editing
        ? await api(`/tasks/${editing.id}`, { method: "PATCH", body: payload })
        : await api("/tasks", { method: "POST", body: payload });
      setFormOpen(false);
      setFlash(editing ? "Topshiriq yangilandi." : "Yangi topshiriq yaratildi.");
      list.reload();
      setDetailId(saved.id);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setFormSaving(false);
    }
  }

  async function submitAction(event) {
    event.preventDefault();
    if (!action) return;
    if (action.target === "submitted") {
      if (actionBundle.images < 1) {
        setActionError("Hisobotni yuborish uchun kamida bitta rasm biriktiring.");
        return;
      }
      if (phoneReport) {
        if (reportTextLength < PHONE_COMMENT_MIN_CHARS) {
          setActionError(
            `Telefonda hisobot uchun kamida ${PHONE_COMMENT_MIN_CHARS} belgidan iborat yozma izoh yozing.`,
          );
          return;
        }
      } else if (actionBundle.documents < 1) {
        setActionError(
          "Kompyuterda hisobotga rasm bilan birga Excel, Word, PDF yoki PowerPoint fayl biriktirilishi shart.",
        );
        return;
      }
    }
    setActionSaving(true);
    setActionError("");
    try {
      if (action.target === "submitted" && actionFiles.length) {
        await uploadTaskFiles(action.task.id, actionFiles);
      }
      const updated = await api(`/tasks/${action.task.id}/status`, {
        method: "POST",
        body: {
          status: action.target,
          comment: actionComment.trim() || null,
          ...(action.target === "submitted" ? { platform: reportPlatform() } : {}),
        },
      });
      setDetail(updated);
      setAction(null);
      setActionComment("");
      setActionFiles([]);
      setAttachMenuOpen(false);
      list.reload();
      setFlash("Topshiriq holati yangilandi.");
    } catch (error) {
      setActionError(error.message);
    } finally {
      setActionSaving(false);
    }
  }

  async function submitComment(event) {
    event.preventDefault();
    if (!commentText.trim() || !detail) return;
    setCommentSaving(true);
    try {
      await api(`/tasks/${detail.id}/comments`, {
        method: "POST",
        body: { body: commentText.trim() },
      });
      setCommentText("");
      const fresh = await api(`/tasks/${detail.id}`);
      setDetail(fresh);
      list.reload();
    } catch (error) {
      setPageError(error.message);
    } finally {
      setCommentSaving(false);
    }
  }

  async function addReportFiles(picked) {
    if (!picked.length) return;
    const prepared = [];
    for (const file of picked) {
      const ready = await compressImage(file);
      if (!isImageFile(ready) && ready.size > MAX_UPLOAD_BYTES) {
        setActionError(`${file.name}: fayl hajmi 4 MB dan oshmasligi kerak.`);
        continue;
      }
      prepared.push(ready);
    }
    if (prepared.length) {
      setActionFiles((current) => [...current, ...prepared]);
    }
  }

  async function uploadTaskFiles(taskId, files) {
    for (const file of files) {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", isImageFile(file) ? "evidence" : "file");
      form.append("note", file.name);
      await api(`/tasks/${taskId}/attachments`, { method: "POST", form });
    }
  }

  async function uploadAttachments() {
    if (!detail || !uploadFiles.length) return;
    setUploading(true);
    setUploadError("");
    try {
      await uploadTaskFiles(detail.id, uploadFiles);
      setUploadFiles([]);
      const fresh = await api(`/tasks/${detail.id}`);
      setDetail(fresh);
      list.reload();
      setFlash("Hisobot fayllari yuklandi.");
    } catch (error) {
      setUploadError(error.message);
    } finally {
      setUploading(false);
    }
  }

  async function removeAttachment(attachment) {
    if (!detail) return;
    setDeletingAttachmentId(attachment.id);
    setUploadError("");
    try {
      await api(`/tasks/${detail.id}/attachments/${attachment.id}`, {
        method: "DELETE",
      });
      const fresh = await api(`/tasks/${detail.id}`);
      setDetail(fresh);
      list.reload();
      setFlash("Fayl o‘chirildi.");
    } catch (error) {
      setUploadError(error.message);
    } finally {
      setDeletingAttachmentId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await api(`/tasks/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      setDetailId(null);
      setDetail(null);
      list.reload();
      setFlash("Topshiriq o‘chirildi.");
    } catch (error) {
      setPageError(error.message);
    }
  }

  const tasks = list.data?.items || [];
  const transitions = allowedTransitions(detail, user);
  const total = list.data?.total || 0;

  return (
    <>
      <PageHeader
        title="Topshiriqlar"
        subtitle="Topshiriqlarni kuzatish, ijro holatini boshqarish va eslatmalar qo‘yish."
        actions={
          manager && (
            <button type="button" className="primary" onClick={openCreate}>
              <Icon name="plus" size={16} /> Yangi topshiriq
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

      <div className="filters">
        <div className="searchfield">
          <Icon name="search" size={16} />
          <input
            type="search"
            aria-label="Topshiriqni qidirish"
            placeholder="Topshiriqni qidirish..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          className="field"
          aria-label="Holat bo‘yicha filtr"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="all">Barcha holatlar</option>
          {Object.entries(STATUS_META).map(([value, meta]) => (
            <option key={value} value={value}>
              {meta.label}
            </option>
          ))}
        </select>
        <select
          className="field"
          aria-label="Muhimlik bo‘yicha filtr"
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
        >
          <option value="all">Barcha muhimlik</option>
          {Object.entries(PRIORITY_META).map(([value, meta]) => (
            <option key={value} value={value}>
              {meta.label}
            </option>
          ))}
        </select>
        <label className={`togglebtn ${mine ? "active" : ""}`}>
          <input
            type="checkbox"
            checked={mine}
            onChange={(event) => setMine(event.target.checked)}
          />
          <Icon name="user" size={15} /> Menga biriktirilgan
        </label>
        <button type="button" className="ghostbtn" onClick={list.reload}>
          <Icon name="refresh" size={15} /> Yangilash
        </button>
      </div>

      <SectionCard
        title={`Topshiriqlar ro‘yxati`}
        subtitle={`Jami: ${total} ta`}
        actions={<Badge tone="muted">{list.loading ? "Yuklanmoqda" : `${tasks.length} ko‘rsatilgan`}</Badge>}
      >
        {list.loading && <LoadingBlock />}
        {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
        {!list.loading && !list.error && (
          tasks.length ? (
            <>
              <div className="tasklist">
                {tasks.map((task) => (
                  <TaskRow key={task.id} task={task} onClick={() => setDetailId(task.id)} />
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={total}
                onChange={setPage}
              />
            </>
          ) : (
            <EmptyState
              icon="search"
              title="Topshiriq topilmadi"
              text="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring."
              action={
                manager ? (
                  <button type="button" className="secondary" onClick={openCreate}>
                    <Icon name="plus" size={15} /> Yangi topshiriq
                  </button>
                ) : null
              }
            />
          )
        )}
      </SectionCard>

      {detailId && (
        <Modal
          open
          wide
          title={detail?.title || "Topshiriq"}
          subtitle={detail ? `${detail.department?.name || "Bo‘limsiz"} · ${STATUS_META[detail.status]?.label}` : ""}
          onClose={() => setDetailId(null)}
          footer={
            detail ? (
              <div className="modalfooter">
                <div className="modalfooter-left">
                  {manager && (
                    <>
                      <button type="button" className="ghostbtn" onClick={() => openEdit(detail)}>
                        <Icon name="edit" size={15} /> Tahrirlash
                      </button>
                      <button
                        type="button"
                        className="ghostbtn danger"
                        onClick={() => setDeleteTarget(detail)}
                      >
                        <Icon name="trash" size={15} /> O‘chirish
                      </button>
                    </>
                  )}
                </div>
                <div className="modalfooter-right">
                  {transitions.map((target) => (
                    <button
                      key={target}
                      type="button"
                      className={target === "approved" ? "primary" : target === "cancelled" ? "dangerbtn" : "secondary"}
                      onClick={() => {
                        setAction({ task: detail, target });
                        setActionComment("");
                        setActionFiles([]);
                        setActionError("");
                        setAttachMenuOpen(false);
                      }}
                    >
                      <Icon name={ACTION_META[target].icon} size={15} />
                      {ACTION_META[target].label}
                    </button>
                  ))}
                  <button type="button" className="secondary" onClick={() => setDetailId(null)}>
                    Yopish
                  </button>
                </div>
              </div>
            ) : null
          }
        >
          {detailLoading && <LoadingBlock />}
          {!detailLoading && !detail && <EmptyState text="Topshiriq ma’lumotini yuklab bo‘lmadi." />}
          {detail && (
            <div className="taskdetail">
              <div className="detailbadges">
                <StatusBadge status={detail.status} />
                <ReportLight state={detail.report_state} label />
                <PriorityBadge priority={detail.priority} />
                {detail.is_overdue && <Badge tone="danger">Muddati o‘tgan</Badge>}
                {detail.requires_evidence && <Badge tone="warn">Dalil talab qilinadi</Badge>}
              </div>

              <div className="metagrid">
                <MetaItem icon="calendar" label="Bajarish muddati">
                  <span className={dueTone(detail)}>{deadlineText(detail)}</span>
                </MetaItem>
                <MetaItem icon="send" label="Hisobot yuborilgan">
                  {detail.submitted_at ? formatDateTime(detail.submitted_at) : "Hali yuborilmagan"}
                </MetaItem>
                <MetaItem icon="building" label="Bo‘lim">
                  {detail.department?.name || "Belgilanmagan"}
                </MetaItem>
                <MetaItem icon="user" label="Mas’ul">
                  {detail.created_by?.full_name || "—"}
                </MetaItem>
              </div>

              <div className="reminderbox">
                <Icon name="bellRing" size={17} />
                <div>
                  <b>Avtomatik eslatmalar</b>
                  <span>
                    Muddatga 2 soat, 1 soat, 30 daqiqa, 15 daqiqa qolganda, muddat
                    vaqtida va o‘tganidan 1 soat keyin ovozli eslatma yuboriladi.
                  </span>
                </div>
              </div>

              <div className="detailsection">
                <h4>Tavsif</h4>
                {detail.description ? (
                  <p className="prewrap">{detail.description}</p>
                ) : (
                  <p className="muted">Tavsif kiritilmagan.</p>
                )}
              </div>

              <div className="detailsection">
                <h4>Hisobot fayllari ({(detail.attachments || []).length})</h4>
                {(detail.attachments || []).length ? (
                  <div className="attachmentgrid">
                    {detail.attachments.map((attachment) => (
                      <AttachmentPreview
                        key={attachment.id}
                        attachment={attachment}
                        onDelete={manager ? removeAttachment : undefined}
                        deleting={deletingAttachmentId === attachment.id}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="muted">Hozircha fayl biriktirilmagan.</p>
                )}

                {(manager ||
                  (detail.assignees || []).some((link) => link.user?.id === user.id)) && (
                  <div className="uploadbox">
                    <label className="uploadpick">
                      <Icon name="file" size={16} />
                      <span>
                        {uploadFiles.length
                          ? `${uploadFiles.length} ta fayl tanlandi`
                          : "Rasm yoki fayl tanlang"}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                        onChange={(event) => {
                          setUploadFiles(Array.from(event.target.files || []));
                          setUploadError("");
                        }}
                      />
                    </label>
                    {uploadFiles.length > 0 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={uploadAttachments}
                        disabled={uploading}
                      >
                        {uploading ? <Spinner size={14} /> : <Icon name="save" size={14} />}
                        Yuklash
                      </button>
                    )}
                    {uploadError && (
                      <span className="muted danger" role="alert">
                        {uploadError}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="detailsection">
                {(detail.assignees || []).length ? (
                  <div className="assignees">
                    {detail.assignees.map((link) => (
                      <span className="assignee" key={link.user.id}>
                        <Avatar name={link.user.full_name} size={28} />
                        <span>
                          <b>{link.user.full_name}</b>
                          <small>{link.user.position || "Xodim"}</small>
                        </span>
                        {link.is_lead && <Badge tone="violet">Asosiy</Badge>}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="muted">Ijrochi biriktirilmagan.</p>
                )}
              </div>

              <div className="detailsection">
                <h4>Izohlar ({(detail.comments || []).length})</h4>
                <div className="comments">
                  {(detail.comments || []).length ? (
                    detail.comments.map((comment) => (
                      <div className="comment" key={comment.id}>
                        <Avatar name={comment.author?.full_name} size={30} />
                        <div>
                          <b>{comment.author?.full_name || "Foydalanuvchi"}</b>
                          <small>{formatDateTime(comment.created_at)}</small>
                          <p>{comment.body}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted">Hozircha izoh yo‘q.</p>
                  )}
                </div>
                <form className="commentform" onSubmit={submitComment}>
                  <textarea
                    aria-label="Izoh matni"
                    placeholder="Izoh qoldirish..."
                    rows={2}
                    value={commentText}
                    onChange={(event) => setCommentText(event.target.value)}
                  />
                  <button
                    type="submit"
                    className="secondary"
                    disabled={commentSaving || !commentText.trim()}
                  >
                    {commentSaving ? <Spinner size={15} /> : <Icon name="send" size={15} />}
                    Yuborish
                  </button>
                </form>
              </div>

              {(detail.history || []).length > 0 && (
                <details className="history">
                  <summary>Holat tarixi ({detail.history.length})</summary>
                  <ul>
                    {detail.history.map((entry) => (
                      <li key={entry.id}>
                        <span className={`historydot tone-${entry.to_status}`} />
                        <div>
                          <b>{STATUS_META[entry.to_status]?.label || entry.to_status}</b>
                          <small>
                            {entry.changed_by?.full_name || "Tizim"} ·{" "}
                            {formatDateTime(entry.created_at)}
                          </small>
                          {entry.comment && <p>{entry.comment}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </Modal>
      )}

      {formOpen && (
        <Modal
          open
          wide
          title={editing ? "Topshiriqni tahrirlash" : "Yangi topshiriq"}
          subtitle="Barcha maydonlarni to‘ldiring. Eslatma ovozli bildirishnoma bilan keladi."
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setFormOpen(false)}>
                Bekor qilish
              </button>
              <button type="submit" form="task-form" className="primary" disabled={formSaving}>
                {formSaving ? <Spinner size={15} /> : <Icon name="save" size={15} />}
                {editing ? "Saqlash" : "Yaratish"}
              </button>
            </>
          }
        >
          <form id="task-form" className="formgrid" onSubmit={submitForm}>
            <Field label="Topshiriq nomi" htmlFor="task-title" className="span2">
              <input
                id="task-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Masalan: Haftalik hisobotni tayyorlash"
                required
                autoFocus
              />
            </Field>
            <Field label="Tavsif" htmlFor="task-desc" className="span2">
              <textarea
                id="task-desc"
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Topshiriq mazmuni va kutilayotgan natija"
              />
            </Field>
            <Field label="Muhimlik" htmlFor="task-priority">
              <select
                id="task-priority"
                value={form.priority}
                onChange={(event) => setForm({ ...form, priority: event.target.value })}
              >
                {Object.entries(PRIORITY_META).map(([value, meta]) => (
                  <option key={value} value={value}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Bo‘lim" htmlFor="task-department">
              <select
                id="task-department"
                value={form.department_id}
                onChange={(event) => setForm({ ...form, department_id: event.target.value })}
              >
                <option value="">Bo‘limsiz</option>
                {(departments.data || []).map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Bajarish muddati" htmlFor="task-due">
              <input
                id="task-due"
                type="datetime-local"
                value={form.due_at}
                onChange={(event) => setForm({ ...form, due_at: event.target.value })}
                required
              />
            </Field>
            <Field
              label="Avtomatik eslatmalar"
              className="span2"
              hint="Muddatga 2 soat, 1 soat, 30 daqiqa, 15 daqiqa qolganda, muddat vaqtida va o‘tganidan 1 soat keyin ovozli eslatma yuboriladi."
            >
              <div className="muted">
                <Icon name="bellRing" size={14} /> Qo‘lda eslatma o‘rnatish shart emas.
              </div>
            </Field>
            <Field label="Ijrochilar" htmlFor="task-assignees" className="span2">
              <div id="task-assignees">
                <AssigneePicker
                  people={assigneePeople}
                  actorRole={user.role}
                  selected={form.assignee_ids}
                  loading={assignable.loading}
                  onChange={(ids) =>
                    setForm((current) => ({ ...current, assignee_ids: ids }))
                  }
                />
                {assignable.error && (
                  <span className="muted">
                    Ijrochilar ro‘yxatini yuklab bo‘lmadi: {assignable.error.message}
                  </span>
                )}
              </div>
            </Field>
            <label className="checkline span2">
              <input
                type="checkbox"
                checked={form.requires_evidence}
                onChange={(event) =>
                  setForm({ ...form, requires_evidence: event.target.checked })
                }
              />
              <span>
                <b>Dalil talab qilinadi</b>
                <small>Tasdiqlashdan oldin foto/video yoki bayonnoma biriktirilishi shart.</small>
              </span>
            </label>
            {formError && (
              <div className="formerror span2" role="alert">
                <Icon name="alert" size={15} /> {formError}
              </div>
            )}
          </form>
        </Modal>
      )}

      {action && (
        <Modal
          open
          title={ACTION_META[action.target].label}
          subtitle={action.task.title}
          onClose={() => setAction(null)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setAction(null)}>
                Bekor qilish
              </button>
              <button
                type="submit"
                form="action-form"
                className={action.target === "approved" ? "primary" : action.target === "cancelled" ? "dangerbtn" : "secondary"}
                disabled={
                  actionSaving ||
                  (action.target === "rework" && actionComment.trim().length < 3) ||
                  (action.target === "submitted" && !reportReady)
                }
              >
                {actionSaving ? <Spinner size={15} /> : <Icon name={ACTION_META[action.target].icon} size={15} />}
                Tasdiqlash
              </button>
            </>
          }
        >
          <form id="action-form" onSubmit={submitAction}>
            <p className="muted">{ACTION_META[action.target].hint}</p>
            {action.target === "submitted" ? (
              <div className="report-composer">
                <div className="report-composer-head">
                  <b>Hisobot</b>
                  <span className="muted">
                    {phoneReport
                      ? `Rasm majburiy · yozma izoh kamida ${PHONE_COMMENT_MIN_CHARS} belgi`
                      : "Rasm majburiy · Excel, Word, PDF yoki PowerPoint’dan kamida bittasi"}
                  </span>
                </div>

                <div className="report-composer-row">
                  <div className="attach-menu-wrap">
                    <button
                      type="button"
                      className={`attach-plus ${attachMenuOpen ? "active" : ""}`}
                      aria-label="Fayl biriktirish"
                      aria-expanded={attachMenuOpen}
                      onClick={() => setAttachMenuOpen((value) => !value)}
                    >
                      <Icon name="plus" size={18} />
                    </button>
                    {attachMenuOpen && (
                      <div className="attach-menu" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAttachMenuOpen(false);
                            imageInputRef.current?.click();
                          }}
                        >
                          <span className="attach-menu-icon">
                            <Icon name="image" size={16} />
                          </span>
                          <span>
                            <b>Rasm biriktirish</b>
                            <small>Majburiy · kamida 1 ta</small>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAttachMenuOpen(false);
                            documentInputRef.current?.click();
                          }}
                        >
                          <span className="attach-menu-icon">
                            <Icon name="file" size={16} />
                          </span>
                          <span>
                            <b>Hujjat biriktirish</b>
                            <small>
                              {phoneReport
                                ? "Excel, Word, PDF · ixtiyoriy"
                                : "Excel, Word, PDF, PowerPoint · majburiy"}
                            </small>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAttachMenuOpen(false);
                            fileInputRef.current?.click();
                          }}
                        >
                          <span className="attach-menu-icon">
                            <Icon name="paperclip" size={16} />
                          </span>
                          <span>
                            <b>Telefondan fayl tanlash</b>
                            <small>Galereya yoki fayllar menejeri</small>
                          </span>
                        </button>
                      </div>
                    )}
                    <input
                      key={`image-${imageInputKey}`}
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(event) => {
                        const picked = Array.from(event.target.files || []);
                        addReportFiles(picked);
                        setImageInputKey((value) => value + 1);
                      }}
                    />
                    <input
                      key={`document-${documentInputKey}`}
                      ref={documentInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                      multiple
                      hidden
                      onChange={(event) => {
                        const picked = Array.from(event.target.files || []);
                        addReportFiles(picked);
                        setDocumentInputKey((value) => value + 1);
                      }}
                    />
                    <input
                      key={`file-${fileInputKey}`}
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                      multiple
                      hidden
                      onChange={(event) => {
                        const picked = Array.from(event.target.files || []);
                        addReportFiles(picked);
                        setFileInputKey((value) => value + 1);
                      }}
                    />
                  </div>
                  <textarea
                    id="action-comment"
                    className="report-composer-input"
                    rows={phoneReport ? 3 : 2}
                    value={actionComment}
                    onChange={(event) => setActionComment(event.target.value)}
                    placeholder={
                      phoneReport
                        ? "Nima qilindi? Qisqa yozma hisobot (kamida 10 belgi)..."
                        : "Hisobot haqida yozing..."
                    }
                  />
                </div>

                <div className="report-composer-foot">
                  {(actionBundle.existingImages > 0 ||
                    actionBundle.existingDocuments > 0 ||
                    actionFiles.length > 0) && (
                    <div className="report-chips">
                      {Array.from({ length: actionBundle.existingImages }).map((_, index) => (
                        <span className="report-chip pinned" key={`existing-image-${index}`}>
                          <Icon name="image" size={13} /> [Image {index + 1}]
                        </span>
                      ))}
                      {Array.from({ length: actionBundle.existingDocuments }).map((_, index) => (
                        <span className="report-chip pinned" key={`existing-doc-${index}`}>
                          <Icon name="file" size={13} /> Hujjat {index + 1}
                        </span>
                      ))}
                      {actionFiles.map((file, index) => {
                        const image = isImageFile(file);
                        const imageNumber =
                          actionBundle.existingImages +
                          1 +
                          actionFiles.slice(0, index).filter((item) => isImageFile(item)).length;
                        return (
                          <span className="report-chip" key={`${file.name}-${index}`}>
                            <Icon name={image ? "image" : "file"} size={13} />
                            {image ? `[Image ${imageNumber}]` : file.name}
                            <button
                              type="button"
                              className="report-chip-remove"
                              aria-label="Biriktirmani olib tashlash"
                              onClick={() =>
                                setActionFiles((current) =>
                                  current.filter((_, itemIndex) => itemIndex !== index),
                                )
                              }
                            >
                              <Icon name="close" size={11} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="report-composer-status">
                    <span className={actionBundle.images > 0 ? "bundle-ok" : "bundle-missing"}>
                      <Icon name={actionBundle.images > 0 ? "check" : "alert"} size={13} />
                      {actionBundle.images > 0
                        ? `Rasm: ${actionBundle.images} ta`
                        : "Rasm biriktirilmagan"}
                    </span>
                    {phoneReport ? (
                      <span
                        className={
                          reportTextLength >= PHONE_COMMENT_MIN_CHARS
                            ? "bundle-ok"
                            : "bundle-missing"
                        }
                      >
                        <Icon
                          name={reportTextLength >= PHONE_COMMENT_MIN_CHARS ? "check" : "alert"}
                          size={13}
                        />
                        Yozma izoh: {reportTextLength}/{PHONE_COMMENT_MIN_CHARS} belgi
                      </span>
                    ) : (
                      <span
                        className={actionBundle.documents > 0 ? "bundle-ok" : "bundle-missing"}
                      >
                        <Icon
                          name={actionBundle.documents > 0 ? "check" : "alert"}
                          size={13}
                        />
                        {actionBundle.documents > 0
                          ? `Hujjat: ${actionBundle.documents} ta`
                          : "Excel/Word/PDF biriktirilmagan"}
                      </span>
                    )}
                  </div>
                </div>

                {actionError && (
                  <div className="formerror" role="alert">
                    <Icon name="alert" size={15} /> {actionError}
                  </div>
                )}
              </div>
            ) : (
              <>
                <Field
                  label={action.target === "rework" ? "Izoh (majburiy)" : "Izoh (ixtiyoriy)"}
                  htmlFor="action-comment"
                >
                  <textarea
                    id="action-comment"
                    rows={3}
                    value={actionComment}
                    onChange={(event) => setActionComment(event.target.value)}
                    placeholder="Qo‘shimcha izoh..."
                    required={action.target === "rework"}
                    autoFocus
                  />
                </Field>
                {actionError && (
                  <div className="formerror" role="alert">
                    <Icon name="alert" size={15} /> {actionError}
                  </div>
                )}
              </>
            )}
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          open
          title="Topshiriqni o‘chirish"
          subtitle={deleteTarget.title}
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setDeleteTarget(null)}>
                Bekor qilish
              </button>
              <button type="button" className="dangerbtn" onClick={confirmDelete}>
                <Icon name="trash" size={15} /> O‘chirish
              </button>
            </>
          }
        >
          <p className="muted">
            Topshiriq o‘chirilgandan so‘ng ro‘yxatdan yo‘qoladi. Bu amalni qaytarish
            uchun administrator yordami kerak bo‘ladi.
          </p>
        </Modal>
      )}
    </>
  );
}
