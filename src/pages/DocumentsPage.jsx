import React, { useEffect, useMemo, useState } from "react";
import { api, buildQuery, downloadFile } from "../api";
import { useApi, useDebounced } from "../hooks.js";
import { Icon } from "../components/Icon.jsx";
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  LoadingBlock,
  MetaItem,
  Modal,
  PageHeader,
  Pagination,
  SectionCard,
  Spinner,
} from "../components/ui.jsx";
import {
  CATEGORY_META,
  canManage,
  formatDate,
  formatDateTime,
} from "../utils.js";

const PAGE_SIZE = 12;

const DOC_STATUS = {
  draft: { label: "Qoralama", tone: "warn" },
  final: { label: "Yakuniy", tone: "approved" },
  archived: { label: "Arxiv", tone: "muted" },
};

export default function DocumentsPage({ user }) {
  const manager = canManage(user.role);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query);
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    template_id: "",
    doc_date: new Date().toISOString().slice(0, 10),
    body: "",
    data: {},
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [flash, setFlash] = useState("");
  const [pageError, setPageError] = useState("");
  const [exporting, setExporting] = useState("");

  const listPath = useMemo(
    () =>
      `/documents${buildQuery({
        page,
        page_size: PAGE_SIZE,
        q: debouncedQuery,
        category: category === "all" ? undefined : category,
      })}`,
    [page, debouncedQuery, category],
  );
  const list = useApi(listPath);
  const templates = useApi("/templates", { enabled: createOpen && manager });

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, category]);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      return undefined;
    }
    let alive = true;
    setDetailLoading(true);
    api(`/documents/${detailId}`)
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

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 4000);
    return () => clearTimeout(timer);
  }, [flash]);

  const selectedTemplate = (templates.data || []).find(
    (template) => template.id === form.template_id,
  );

  function openCreate() {
    setForm({
      title: "",
      template_id: "",
      doc_date: new Date().toISOString().slice(0, 10),
      body: "",
      data: {},
    });
    setFormError("");
    setCreateOpen(true);
  }

  function pickTemplate(templateId) {
    const template = (templates.data || []).find((item) => item.id === templateId);
    const data = {};
    (template?.fields || []).forEach((field) => {
      data[field.key] = field.default ?? "";
    });
    setForm((value) => ({
      ...value,
      template_id: templateId,
      title: value.title || template?.name || "",
      data,
    }));
  }

  async function submitForm(event) {
    event.preventDefault();
    if (!form.title.trim()) {
      setFormError("Hujjat nomini kiriting.");
      return;
    }
    if (!form.template_id && !form.body.trim()) {
      setFormError("Shablon tanlang yoki hujjat matnini kiriting.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api("/documents", {
        method: "POST",
        body: {
          title: form.title.trim(),
          template_id: form.template_id || null,
          doc_date: form.doc_date || null,
          category: selectedTemplate?.category || "other",
          data: form.data,
          body: form.template_id ? null : form.body.trim(),
        },
      });
      setCreateOpen(false);
      setFlash("Hujjat yaratildi.");
      list.reload();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function exportDocument(document, format) {
    setExporting(`${document.id}-${format}`);
    setPageError("");
    try {
      const result = await api(`/documents/${document.id}/export`, {
        method: "POST",
        body: { format },
      });
      if (result?.file?.id) {
        await downloadFile(result.file.id, result.file.filename);
        setFlash(`${format.toUpperCase()} fayl yuklab olindi.`);
      }
    } catch (error) {
      setPageError(
        error.message.includes("export")
          ? "Eksport xizmati ishlamayapti. Export service (port 4200) yoqilganini tekshiring."
          : error.message,
      );
    } finally {
      setExporting("");
    }
  }

  const documents = list.data?.items || [];

  return (
    <>
      <PageHeader
        title="Hujjatlar"
        subtitle="Buyruqlar, bayonnomalar va boshqa rasmiy hujjatlar."
        actions={
          manager && (
            <button type="button" className="primary" onClick={openCreate}>
              <Icon name="plus" size={16} /> Yangi hujjat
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
            placeholder="Hujjat nomi yoki raqami..."
            aria-label="Hujjatni qidirish"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          className="field"
          aria-label="Kategoriya bo‘yicha filtr"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="all">Barcha kategoriyalar</option>
          {Object.entries(CATEGORY_META).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" className="ghostbtn" onClick={list.reload}>
          <Icon name="refresh" size={15} /> Yangilash
        </button>
      </div>

      <SectionCard
        title="Hujjatlar ro‘yxati"
        subtitle={`Jami: ${list.data?.total || 0} ta`}
      >
        {list.loading && <LoadingBlock />}
        {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
        {!list.loading && !list.error && (
          documents.length ? (
            <>
              <div className="doclist">
                {documents.map((doc) => {
                  const status = DOC_STATUS[doc.status] || DOC_STATUS.draft;
                  return (
                    <button
                      type="button"
                      className="docrow"
                      key={doc.id}
                      onClick={() => setDetailId(doc.id)}
                    >
                      <span className="docicon">
                        <Icon name="docs" size={18} />
                      </span>
                      <span className="docmain">
                        <b>{doc.title}</b>
                        <small>
                          {doc.doc_number ? `№ ${doc.doc_number} · ` : ""}
                          {CATEGORY_META[doc.category] || doc.category}
                          {doc.department?.name ? ` · ${doc.department.name}` : ""}
                        </small>
                      </span>
                      <span className="docmeta">
                        <Badge tone={status.tone}>{status.label}</Badge>
                        <small>{formatDate(doc.doc_date || doc.created_at)}</small>
                        <Icon name="chevronRight" size={15} />
                      </span>
                    </button>
                  );
                })}
              </div>
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={list.data?.total || 0}
                onChange={setPage}
              />
            </>
          ) : (
            <EmptyState
              icon="docs"
              title="Hujjat topilmadi"
              text="Qidiruvni o‘zgartiring yoki yangi hujjat yarating."
              action={
                manager ? (
                  <button type="button" className="secondary" onClick={openCreate}>
                    <Icon name="plus" size={15} /> Yangi hujjat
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
          title={detail?.title || "Hujjat"}
          subtitle={detail ? `${CATEGORY_META[detail.category] || detail.category}${detail.doc_number ? ` · № ${detail.doc_number}` : ""}` : ""}
          onClose={() => setDetailId(null)}
          footer={
            <div className="modalfooter">
              <div className="modalfooter-left">
                {detail && manager && (
                  <>
                    <button
                      type="button"
                      className="secondary"
                      disabled={exporting === `${detail.id}-docx`}
                      onClick={() => exportDocument(detail, "docx")}
                    >
                      {exporting === `${detail.id}-docx` ? <Spinner size={15} /> : <Icon name="download" size={15} />}
                      DOCX
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={exporting === `${detail.id}-pdf`}
                      onClick={() => exportDocument(detail, "pdf")}
                    >
                      {exporting === `${detail.id}-pdf` ? <Spinner size={15} /> : <Icon name="download" size={15} />}
                      PDF
                    </button>
                  </>
                )}
              </div>
              <button type="button" className="secondary" onClick={() => setDetailId(null)}>
                Yopish
              </button>
            </div>
          }
        >
          {detailLoading && <LoadingBlock />}
          {!detailLoading && detail && (
            <div className="docdetail">
              <div className="metagrid">
                <MetaItem icon="calendar" label="Hujjat sanasi">
                  {formatDate(detail.doc_date || detail.created_at)}
                </MetaItem>
                <MetaItem icon="user" label="Muallif">
                  {detail.created_by?.full_name || "—"}
                </MetaItem>
                <MetaItem icon="building" label="Bo‘lim">
                  {detail.department?.name || "Umumiy"}
                </MetaItem>
                <MetaItem icon="file" label="Versiya">
                  v{detail.version} · {detail.template_name || "Erkin matn"}
                </MetaItem>
              </div>
              {detail.file && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => downloadFile(detail.file.id, detail.file.filename)}
                >
                  <Icon name="download" size={15} /> {detail.file.filename}
                </button>
              )}
              <div className="docbody">
                {detail.body_rendered || "Hujjat matni mavjud emas."}
              </div>
            </div>
          )}
        </Modal>
      )}

      {createOpen && (
        <Modal
          open
          wide
          title="Yangi hujjat"
          subtitle="Shablon tanlang yoki erkin matn kiriting."
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button type="button" className="secondary" onClick={() => setCreateOpen(false)}>
                Bekor qilish
              </button>
              <button type="submit" form="doc-form" className="primary" disabled={saving}>
                {saving ? <Spinner size={15} /> : <Icon name="save" size={15} />} Yaratish
              </button>
            </>
          }
        >
          <form id="doc-form" className="formgrid" onSubmit={submitForm}>
            <Field label="Hujjat nomi" htmlFor="doc-title" className="span2">
              <input
                id="doc-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Buyruq nomi"
                required
                autoFocus
              />
            </Field>
            <Field label="Shablon" htmlFor="doc-template">
              <select
                id="doc-template"
                value={form.template_id}
                onChange={(event) => pickTemplate(event.target.value)}
              >
                <option value="">Erkin matn</option>
                {(templates.data || []).map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Hujjat sanasi" htmlFor="doc-date">
              <input
                id="doc-date"
                type="date"
                value={form.doc_date}
                onChange={(event) => setForm({ ...form, doc_date: event.target.value })}
              />
            </Field>

            {selectedTemplate ? (
              <>
                {(selectedTemplate.fields || []).map((field) => (
                  <Field
                    key={field.key}
                    label={`${field.label}${field.required ? " *" : ""}`}
                    htmlFor={`field-${field.key}`}
                    className={field.type === "textarea" ? "span2" : ""}
                  >
                    {field.type === "textarea" ? (
                      <textarea
                        id={`field-${field.key}`}
                        rows={3}
                        value={form.data[field.key] ?? ""}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            data: { ...form.data, [field.key]: event.target.value },
                          })
                        }
                      />
                    ) : field.type === "select" ? (
                      <select
                        id={`field-${field.key}`}
                        value={form.data[field.key] ?? ""}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            data: { ...form.data, [field.key]: event.target.value },
                          })
                        }
                      >
                        <option value="">Tanlang...</option>
                        {(field.options || []).map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={`field-${field.key}`}
                        type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                        value={form.data[field.key] ?? ""}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            data: { ...form.data, [field.key]: event.target.value },
                          })
                        }
                      />
                    )}
                  </Field>
                ))}
              </>
            ) : (
              <Field label="Hujjat matni" htmlFor="doc-body" className="span2">
                <textarea
                  id="doc-body"
                  rows={7}
                  value={form.body}
                  onChange={(event) => setForm({ ...form, body: event.target.value })}
                  placeholder="Hujjat matnini kiriting..."
                />
              </Field>
            )}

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
