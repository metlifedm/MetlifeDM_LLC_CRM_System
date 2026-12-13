import { CalendarDays, Clock3, FileText, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import { EmptyState, LoadingState } from '../../components/OrganizationUI.jsx';

const CATEGORIES = [
  ['development', 'Development'],
  ['design', 'Design'],
  ['seo', 'SEO'],
  ['marketing', 'Marketing'],
  ['content', 'Content'],
  ['quality_assurance', 'Quality assurance'],
  ['research', 'Research'],
  ['meeting', 'Meeting'],
  ['other', 'Other'],
];

function localDateValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function emptyForm() {
  return {
    workDate: localDateValue(),
    hours: '1',
    category: 'development',
    summary: '',
    details: '',
  };
}

function formatDuration(minutes = 0) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder}m`;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function formatWorkDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function contributorName(contributor) {
  return [contributor?.firstName, contributor?.lastName].filter(Boolean).join(' ') || 'Team member';
}

function ContributionForm({ busy, onSubmit }) {
  const [form, setForm] = useState(emptyForm);

  function submit(event) {
    event.preventDefault();
    onSubmit({
      workDate: form.workDate,
      minutes: Math.round(Number(form.hours) * 60),
      category: form.category,
      summary: form.summary,
      details: form.details || undefined,
    });
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Work date">
          <input
            className={inputClass}
            type="date"
            required
            max={localDateValue()}
            value={form.workDate}
            onChange={(event) => setForm({ ...form, workDate: event.target.value })}
          />
        </Field>
        <Field label="Time contributed" hint="Enter hours, for example 1.5">
          <input
            className={inputClass}
            type="number"
            min="0.25"
            max="24"
            step="0.25"
            required
            value={form.hours}
            onChange={(event) => setForm({ ...form, hours: event.target.value })}
          />
        </Field>
      </div>
      <Field label="Work category">
        <select
          className={inputClass}
          value={form.category}
          onChange={(event) => setForm({ ...form, category: event.target.value })}
        >
          {CATEGORIES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="What did you complete?">
        <input
          className={inputClass}
          minLength="2"
          maxLength="240"
          required
          placeholder="Example: Completed the responsive dashboard layout"
          value={form.summary}
          onChange={(event) => setForm({ ...form, summary: event.target.value })}
        />
      </Field>
      <Field label="Details" hint="Optional: add outcomes, links, blockers, or next steps">
        <textarea
          className={`${inputClass} min-h-28 resize-y`}
          maxLength="4000"
          value={form.details}
          onChange={(event) => setForm({ ...form, details: event.target.value })}
        />
      </Field>
      <button
        className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-60"
        disabled={busy}
      >
        {busy ? 'Saving contribution…' : 'Save contribution'}
      </button>
    </form>
  );
}

export function ProjectContributions({
  data,
  loading,
  loadingMore,
  busy,
  canLog,
  onAdd,
  onLoadMore,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const summary = data?.summary ?? { count: 0, totalMinutes: 0, contributorCount: 0 };
  const contributions = data?.contributions ?? [];

  async function submit(payload) {
    const saved = await onAdd(payload);
    if (saved) setFormOpen(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-black text-navy dark:text-white">Contribution log</h4>
          <p className="text-sm text-slate-500">
            {summary.visibility === 'self'
              ? 'Your recorded work for this project.'
              : 'Recorded work from every project contributor.'}
          </p>
        </div>
        {canLog && (
          <button
            className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
            onClick={() => setFormOpen(true)}
          >
            <Plus className="size-4" /> Log contribution
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard icon={FileText} label="Log entries" value={summary.count} />
        <SummaryCard
          icon={Clock3}
          label="Hours contributed"
          value={formatDuration(summary.totalMinutes)}
        />
        <SummaryCard icon={Users} label="Contributors" value={summary.contributorCount} />
      </div>

      {loading ? (
        <LoadingState />
      ) : contributions.length ? (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
          {contributions.map((entry) => (
            <article key={entry._id} className="bg-white p-4 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-navy dark:text-slate-200">
                      {contributorName(entry.contributor)}
                    </span>
                    {entry.contributor?.employeeId && <span>#{entry.contributor.employeeId}</span>}
                    <span className="rounded-full bg-slate-100 px-2 py-1 font-semibold capitalize dark:bg-slate-800">
                      {entry.category.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <h5 className="mt-2 font-bold text-navy dark:text-white">{entry.summary}</h5>
                  {entry.details && (
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {entry.details}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right text-xs text-slate-500">
                  <p className="inline-flex items-center gap-1 font-bold text-navy dark:text-slate-200">
                    <Clock3 className="size-3.5" /> {formatDuration(entry.minutes)}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" /> {formatWorkDate(entry.workDate)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No contributions logged"
          description={
            canLog
              ? 'Add the first record of work completed on this project.'
              : 'Project contributions will appear here.'
          }
        />
      )}

      {(data?.pagination?.page ?? 1) < (data?.pagination?.pages ?? 1) && (
        <div className="text-center">
          <button
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-navy disabled:opacity-60 dark:border-slate-700 dark:text-white"
            disabled={loadingMore}
            onClick={onLoadMore}
          >
            {loadingMore ? 'Loading more…' : 'Load older contributions'}
          </button>
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Log contribution">
        <ContributionForm key={String(formOpen)} busy={busy} onSubmit={submit} />
      </Modal>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900">
      <Icon className="size-4 text-gold-dark" />
      <p className="mt-2 text-xs text-slate-500">{label}</p>
      <p className="text-lg font-black text-navy dark:text-white">{value}</p>
    </div>
  );
}
