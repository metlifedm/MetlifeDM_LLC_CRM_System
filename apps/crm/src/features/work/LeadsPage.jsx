import {
  Archive,
  CircleDollarSign,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  UserRoundCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
} from '../../components/OrganizationUI.jsx';
import { departmentsApi, employeesApi } from '../organization/organization.service.js';
import { leadsApi } from './work.service.js';

const stages = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
const editableStages = stages.filter((stage) => stage !== 'won');
const emptyForm = {
  title: '',
  companyName: '',
  contactName: '',
  email: '',
  phone: '',
  source: 'website',
  services: '',
  estimatedValue: '',
  assignedTo: '',
  department: '',
  nextFollowUpAt: '',
};

function leadDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function LeadForm({ initial, employees, departments, onSubmit, busy }) {
  const [form, setForm] = useState(() =>
    initial
      ? {
          title: initial.title,
          companyName: initial.companyName ?? '',
          contactName: initial.contact?.name ?? '',
          email: initial.contact?.email ?? '',
          phone: initial.contact?.phone ?? '',
          source: initial.source,
          services: initial.serviceRequirements?.join(', ') ?? '',
          estimatedValue: initial.estimatedValue ?? '',
          assignedTo: initial.assignedTo?._id ?? '',
          department: initial.department?._id ?? '',
          nextFollowUpAt: leadDateTime(initial.nextFollowUpAt),
          stage: initial.stage,
        }
      : { ...emptyForm, stage: 'new' },
  );
  function submit(event) {
    event.preventDefault();
    onSubmit({
      title: form.title,
      companyName: form.companyName || undefined,
      contact: {
        name: form.contactName,
        email: form.email || undefined,
        phone: form.phone || undefined,
      },
      source: form.source,
      serviceRequirements: form.services
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
      estimatedValue: Number(form.estimatedValue || 0),
      currency: 'USD',
      stage: form.stage,
      assignedTo: form.assignedTo || (initial ? null : undefined),
      department: form.department || (initial ? null : undefined),
      nextFollowUpAt: form.nextFollowUpAt || (initial ? null : undefined),
    });
  }
  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Opportunity title">
          <input
            className={inputClass}
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </Field>
        <Field label="Company">
          <input
            className={inputClass}
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          />
        </Field>
        <Field label="Contact name">
          <input
            className={inputClass}
            required
            value={form.contactName}
            onChange={(e) => setForm({ ...form, contactName: e.target.value })}
          />
        </Field>
        <Field label="Contact email">
          <input
            className={inputClass}
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Phone">
          <input
            className={inputClass}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Field>
        <Field label="Lead source">
          <select
            className={inputClass}
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
          >
            {[
              'website',
              'referral',
              'social_media',
              'email',
              'advertising',
              'outbound',
              'other',
            ].map((v) => (
              <option key={v} value={v}>
                {v.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pipeline stage">
          <select
            className={inputClass}
            value={form.stage}
            onChange={(e) => setForm({ ...form, stage: e.target.value })}
          >
            {editableStages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Estimated value">
          <input
            className={inputClass}
            type="number"
            min="0"
            value={form.estimatedValue}
            onChange={(e) => setForm({ ...form, estimatedValue: e.target.value })}
          />
        </Field>
        <Field label="Next follow-up">
          <input
            className={inputClass}
            type="datetime-local"
            value={form.nextFollowUpAt}
            onChange={(e) => setForm({ ...form, nextFollowUpAt: e.target.value })}
          />
        </Field>
        <Field label="Assigned employee">
          <select
            className={inputClass}
            value={form.assignedTo}
            onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
          >
            <option value="">Unassigned</option>
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Department">
          <select
            className={inputClass}
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          >
            <option value="">Unassigned</option>
            {departments.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Services" hint="Comma-separated">
        <input
          className={inputClass}
          value={form.services}
          onChange={(e) => setForm({ ...form, services: e.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        {busy ? 'Saving…' : initial ? 'Save lead' : 'Create lead'}
      </button>
    </form>
  );
}

export function LeadsPage() {
  const user = useSelector((state) => state.auth.user);
  const [leads, setLeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const canCreate = user.role !== 'employee';
  const canConvert = user.role !== 'employee';
  const canArchive = user.role === 'ceo';
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [leadData, peopleData, deptData] = await Promise.all([
        leadsApi.list({ limit: 100, search }),
        employeesApi.list({ limit: 100 }),
        departmentsApi.list(),
      ]);
      setLeads(leadData.leads);
      setEmployees(peopleData.employees);
      setDepartments(deptData.departments);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [search]);
  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);
  async function save(payload) {
    setBusy(true);
    try {
      if (editing) await leadsApi.update(editing._id, payload);
      else await leadsApi.create(payload);
      setCreateOpen(false);
      setEditing(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!window.confirm(`Archive ${selected.title}? It will be removed from the lead pipeline.`))
      return;
    setBusy(true);
    try {
      await leadsApi.archive(selected._id);
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function changeStage(lead, stage) {
    setBusy(true);
    try {
      await leadsApi.update(lead._id, { stage });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function open(id) {
    setBusy(true);
    try {
      const data = await leadsApi.get(id);
      setSelected(data.lead);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function addNote() {
    if (!note.trim()) return;
    setBusy(true);
    try {
      const data = await leadsApi.note(selected._id, note);
      setSelected(data.lead);
      setNote('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function convert() {
    if (!window.confirm('Convert this qualified lead into a client?')) return;
    setBusy(true);
    try {
      await leadsApi.convert(selected._id, {
        type: selected.companyName ? 'company' : 'individual',
        name: selected.companyName || selected.contact.name,
        accountManager: selected.assignedTo?._id,
        department: selected.department?._id,
      });
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const byStage = Object.fromEntries(
    stages.map((stage) => [stage, leads.filter((lead) => lead.stage === stage)]),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales CRM"
        title="Lead pipeline"
        description="Track opportunities, owners, follow-ups, proposals, notes, and client conversion."
        action={
          canCreate ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              onClick={() => {
                setEditing(null);
                setCreateOpen(true);
              }}
            >
              <Plus className="size-4" />
              New lead
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          className={`${inputClass} mt-0 pl-9`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search opportunities"
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : leads.length ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => (
            <section
              key={stage}
              className="w-72 shrink-0 rounded-2xl bg-slate-100/80 p-3 dark:bg-slate-900"
            >
              <header className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {stage}
                </h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold dark:bg-slate-800">
                  {byStage[stage].length}
                </span>
              </header>
              <div className="space-y-3">
                {byStage[stage].map((lead) => (
                  <article
                    key={lead._id}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-800"
                    onClick={() => open(lead._id)}
                  >
                    <p className="text-xs font-bold text-gold-dark">{lead.leadNumber}</p>
                    <h3 className="mt-1 font-bold text-navy dark:text-white">{lead.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {lead.companyName || lead.contact.name}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <CircleDollarSign className="size-3.5" />$
                        {Number(lead.estimatedValue).toLocaleString()}
                      </span>
                      <span className="text-slate-500">
                        {lead.assignedTo?.firstName || 'Unassigned'}
                      </span>
                    </div>
                    {!lead.convertedClient && (
                      <select
                        className={`${inputClass} mt-3 py-1.5 text-xs`}
                        value={lead.stage}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => changeStage(lead, e.target.value)}
                        disabled={busy}
                      >
                        {editableStages.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No leads found"
          description="Create the first opportunity or adjust your search."
        />
      )}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit lead' : 'Create lead'}
        size="max-w-3xl"
      >
        <LeadForm
          key={editing?._id ?? 'create'}
          initial={editing}
          employees={employees}
          departments={departments}
          onSubmit={save}
          busy={busy}
        />
      </Modal>
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Lead details"
        size="max-w-3xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-gold-dark">{selected.leadNumber}</p>
                <h3 className="text-2xl font-black text-navy dark:text-white">{selected.title}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selected.contact.name} ·{' '}
                  {selected.contact.email || selected.contact.phone || 'No contact channel'}
                </p>
              </div>
              {(canCreate || canArchive) && (
                <div className="flex gap-2">
                  {canCreate && !selected.convertedClient && (
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
                      onClick={() => {
                        setEditing(selected);
                        setSelected(null);
                        setCreateOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" /> Edit
                    </button>
                  )}
                  {canArchive && (
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-900 dark:text-red-300"
                      onClick={archive}
                      disabled={busy}
                    >
                      <Archive className="size-3.5" /> Archive
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Info label="Stage" value={selected.stage} />
              <Info label="Value" value={`$${Number(selected.estimatedValue).toLocaleString()}`} />
              <Info
                label="Owner"
                value={
                  selected.assignedTo
                    ? `${selected.assignedTo.firstName} ${selected.assignedTo.lastName}`
                    : 'Unassigned'
                }
              />
            </div>
            {canConvert &&
              !selected.convertedClient &&
              ['qualified', 'proposal', 'negotiation'].includes(selected.stage) && (
                <button
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white"
                  onClick={convert}
                >
                  <UserRoundCheck className="size-4" />
                  Convert to client
                </button>
              )}
            <div>
              <h4 className="text-sm font-bold">Notes</h4>
              <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                {selected.notes?.map((item) => (
                  <div
                    key={item._id}
                    className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"
                  >
                    {item.content}
                    <p className="mt-1 text-xs text-slate-400">
                      {item.author?.firstName} · {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  className={`${inputClass} mt-0`}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add follow-up note"
                />
                <button
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white"
                  onClick={addNote}
                >
                  <MessageSquarePlus className="size-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-bold capitalize">{value?.replaceAll?.('_', ' ') || value}</p>
    </div>
  );
}
