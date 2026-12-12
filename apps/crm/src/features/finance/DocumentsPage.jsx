import { Archive, Download, File, Search, ShieldCheck, Upload } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/OrganizationUI.jsx';
import { documentsApi } from './finance.service.js';

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 dark:bg-gold-dark dark:text-navy';
const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

function UploadForm({ busy, onSubmit }) {
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'general',
    visibility: 'private',
    entityType: '',
    entityId: '',
    department: '',
  });
  const entity = form.visibility === 'entity';
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(file, {
          ...form,
          entityType: entity ? form.entityType : undefined,
          entityId: entity ? form.entityId : undefined,
        });
      }}
    >
      <Field label="File" hint="PDF, PNG, JPG, WEBP, TXT, CSV, DOCX, or XLSX. Maximum 10 MB.">
        <input
          className={inputClass}
          type="file"
          required
          accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.docx,.xlsx"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Document title">
          <input
            className={inputClass}
            required
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </Field>
        <Field label="Category">
          <select
            className={inputClass}
            value={form.category}
            onChange={(event) => setForm({ ...form, category: event.target.value })}
          >
            {[
              'employee',
              'contract',
              'client',
              'project',
              'deliverable',
              'invoice',
              'expense',
              'payroll',
              'general',
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Visibility">
          <select
            className={inputClass}
            value={form.visibility}
            onChange={(event) => setForm({ ...form, visibility: event.target.value })}
          >
            <option value="private">Private</option>
            <option value="department">Department</option>
            <option value="entity">Linked record</option>
            <option value="company">Company-wide (CEO only)</option>
          </select>
        </Field>
        {form.visibility === 'department' && (
          <Field
            label="Department ID"
            hint="Optional for employees and supervisors; defaults to your department."
          >
            <input
              className={inputClass}
              pattern="[a-fA-F0-9]{24}"
              value={form.department}
              onChange={(event) => setForm({ ...form, department: event.target.value })}
            />
          </Field>
        )}
        {entity && (
          <Field label="Record type">
            <select
              className={inputClass}
              required
              value={form.entityType}
              onChange={(event) => setForm({ ...form, entityType: event.target.value })}
            >
              <option value="">Select type</option>
              {['User', 'Client', 'Project', 'Invoice', 'Expense', 'PayrollRecord'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
        )}
        {entity && (
          <Field label="Record ID" hint="Paste the 24-character ID of the linked record.">
            <input
              className={inputClass}
              pattern="[a-fA-F0-9]{24}"
              required
              value={form.entityId}
              onChange={(event) => setForm({ ...form, entityId: event.target.value })}
            />
          </Field>
        )}
      </div>
      <button className={`${buttonClass} w-full`} disabled={busy || !file}>
        {busy ? 'Uploading…' : 'Upload securely'}
      </button>
    </form>
  );
}

function bytes(value) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await documentsApi.list({ search, category, limit: 100 });
      setDocuments(data.documents);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setLoading(false);
    }
  }, [category, search]);
  useEffect(() => {
    const timeout = setTimeout(load, 200);
    return () => clearTimeout(timeout);
  }, [load]);
  const upload = async (file, metadata) => {
    setBusy(true);
    setError('');
    try {
      await documentsApi.upload(file, metadata);
      setOpen(false);
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };
  const download = async (document) => {
    setBusy(true);
    try {
      const data = await documentsApi.download(document._id);
      window.open(data.download.url, '_blank', 'noopener,noreferrer');
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };
  const archive = async (document) => {
    if (!window.confirm(`Archive ${document.title}?`)) return;
    setBusy(true);
    try {
      await documentsApi.archive(document._id);
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Secure information"
        title="Document vault"
        description="Store and retrieve company records with role, department, owner, and linked-record access controls."
        action={
          <button className={buttonClass} onClick={() => setOpen(true)}>
            <Upload className="size-4" />
            Upload document
          </button>
        }
      />
      <ErrorBanner message={error} />
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_220px] dark:border-slate-800 dark:bg-slate-900">
        <label className="relative">
          <Search className="absolute left-3 top-3.5 size-4 text-slate-400" />
          <input
            className={`${inputClass} mt-0 pl-10`}
            placeholder="Search title, file, or document number"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className={`${inputClass} mt-0`}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {[
            'employee',
            'contract',
            'client',
            'project',
            'deliverable',
            'invoice',
            'expense',
            'payroll',
            'general',
          ].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </section>
      {loading ? (
        <LoadingState />
      ) : !documents.length ? (
        <EmptyState
          title="No documents found"
          description="Upload a file or adjust the current filters."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {documents.map((document) => (
            <article
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              key={document._id}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                  <File className="size-5" />
                </span>
                <StatusBadge value={document.visibility} />
              </div>
              <h2 className="mt-4 font-black text-navy dark:text-white">{document.title}</h2>
              <p className="mt-1 truncate text-sm text-slate-500">{document.originalName}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-slate-400">Reference</dt>
                  <dd className="font-bold">{document.documentNumber}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Size</dt>
                  <dd className="font-bold">{bytes(document.size)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Category</dt>
                  <dd className="font-bold capitalize">{document.category}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Uploaded</dt>
                  <dd className="font-bold">{new Date(document.createdAt).toLocaleDateString()}</dd>
                </div>
              </dl>
              <div className="mt-5 flex gap-2">
                <button
                  className={secondaryButton}
                  disabled={busy}
                  onClick={() => download(document)}
                >
                  <Download className="size-4" />
                  Download
                </button>
                <button
                  aria-label="Archive document"
                  className={secondaryButton}
                  disabled={busy}
                  onClick={() => archive(document)}
                >
                  <Archive className="size-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
        <ShieldCheck className="size-5 shrink-0" />
        Downloads use short-lived authorized links; storage credentials and asset identifiers are
        never exposed in document records.
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Upload document"
        description="The server verifies file type and permissions before private storage."
      >
        <UploadForm busy={busy} onSubmit={upload} />
      </Modal>
    </div>
  );
}
