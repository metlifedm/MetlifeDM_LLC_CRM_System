import { Archive, Building2, Mail, Pencil, Plus, Search, UserRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/OrganizationUI.jsx';
import { departmentsApi, employeesApi } from '../organization/organization.service.js';
import { clientsApi } from './work.service.js';

function clientDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

function ClientForm({ initial, employees, departments, onSubmit, busy }) {
  const [form, setForm] = useState(() => ({
    type: initial?.type ?? 'company',
    name: initial?.name ?? '',
    companyName: initial?.companyName ?? '',
    contactName: initial?.primaryContact?.name ?? '',
    email: initial?.primaryContact?.email ?? '',
    phone: initial?.primaryContact?.phone ?? '',
    address: initial?.address ?? '',
    country: initial?.country ?? '',
    timezone: initial?.timezone ?? 'America/New_York',
    services: initial?.services?.join(', ') ?? '',
    accountManager: initial?.accountManager?._id ?? '',
    department: initial?.department?._id ?? '',
    contractValue: initial?.contract?.value ?? '',
    contractStartDate: clientDate(initial?.contract?.startDate),
    contractEndDate: clientDate(initial?.contract?.endDate),
    contractStatus: initial?.contract?.status ?? 'draft',
    status: initial?.status ?? 'active',
    notes: initial?.notes ?? '',
  }));
  function submit(e) {
    e.preventDefault();
    onSubmit({
      type: form.type,
      name: form.name,
      companyName: form.companyName || undefined,
      primaryContact: {
        name: form.contactName || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
      },
      country: form.country || undefined,
      address: form.address || undefined,
      timezone: form.timezone,
      services: form.services
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
      accountManager: form.accountManager || (initial ? null : undefined),
      department: form.department || (initial ? null : undefined),
      status: form.status,
      notes: form.notes || undefined,
      contract:
        form.contractValue || form.contractStartDate || form.contractEndDate
          ? {
              value: form.contractValue ? Number(form.contractValue) : undefined,
              startDate: form.contractStartDate || undefined,
              endDate: form.contractEndDate || undefined,
              status: form.contractStatus,
            }
          : undefined,
    });
  }
  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client type">
          <select
            className={inputClass}
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="company">Company</option>
            <option value="individual">Individual</option>
          </select>
        </Field>
        <Field label="Display name">
          <input
            className={inputClass}
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Company name">
          <input
            className={inputClass}
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          />
        </Field>
        <Field label="Contact person">
          <input
            className={inputClass}
            value={form.contactName}
            onChange={(e) => setForm({ ...form, contactName: e.target.value })}
          />
        </Field>
        <Field label="Email">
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
        <Field label="Country">
          <input
            className={inputClass}
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
          />
        </Field>
        <Field label="Timezone">
          <input
            className={inputClass}
            required
            value={form.timezone}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
          />
        </Field>
        <Field label="Address">
          <input
            className={inputClass}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </Field>
        <Field label="Contract value">
          <input
            className={inputClass}
            type="number"
            min="0"
            value={form.contractValue}
            onChange={(e) => setForm({ ...form, contractValue: e.target.value })}
          />
        </Field>
        <Field label="Contract start">
          <input
            className={inputClass}
            type="date"
            value={form.contractStartDate}
            onChange={(e) => setForm({ ...form, contractStartDate: e.target.value })}
          />
        </Field>
        <Field label="Contract end">
          <input
            className={inputClass}
            type="date"
            min={form.contractStartDate || undefined}
            value={form.contractEndDate}
            onChange={(e) => setForm({ ...form, contractEndDate: e.target.value })}
          />
        </Field>
        <Field label="Contract status">
          <select
            className={inputClass}
            value={form.contractStatus}
            onChange={(e) => setForm({ ...form, contractStatus: e.target.value })}
          >
            {['draft', 'active', 'expired', 'terminated'].map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Account manager">
          <select
            className={inputClass}
            value={form.accountManager}
            onChange={(e) => setForm({ ...form, accountManager: e.target.value })}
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
        <Field label="Account status">
          <select
            className={inputClass}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="active">Active</option>
            <option value="on_hold">On hold</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>
      <Field label="Purchased services" hint="Comma-separated">
        <input
          className={inputClass}
          value={form.services}
          onChange={(e) => setForm({ ...form, services: e.target.value })}
        />
      </Field>
      <Field label="Internal notes">
        <textarea
          className={`${inputClass} min-h-24`}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        {busy ? 'Saving…' : initial ? 'Save client' : 'Create client'}
      </button>
    </form>
  );
}

export function ClientsPage() {
  const user = useSelector((state) => state.auth.user);
  const canManage = user.role !== 'employee';
  const canArchive = user.role === 'ceo';
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [clientData, peopleData, deptData] = await Promise.all([
        clientsApi.list({ search, limit: 100 }),
        employeesApi.list({ limit: 100 }),
        departmentsApi.list(),
      ]);
      setClients(clientData.clients);
      setEmployees(peopleData.employees);
      setDepartments(deptData.departments);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [search]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  async function save(payload) {
    setBusy(true);
    try {
      if (editing) await clientsApi.update(editing._id, payload);
      else await clientsApi.create(payload);
      setOpen(false);
      setEditing(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function archive(client) {
    if (
      !window.confirm(`Archive ${client.name}? The client will be removed from active CRM lists.`)
    )
      return;
    setBusy(true);
    try {
      await clientsApi.archive(client._id);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function changeStatus(client, status) {
    setBusy(true);
    try {
      await clientsApi.update(client._id, { status });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales CRM"
        title="Clients"
        description="Manage client ownership, purchased services, contacts, contracts, and account status."
        action={
          canManage ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="size-4" />
              New client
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
          placeholder="Search clients"
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : clients.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((client) => (
            <article
              key={client._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-navy text-gold">
                  {client.type === 'company' ? (
                    <Building2 className="size-5" />
                  ) : (
                    <UserRound className="size-5" />
                  )}
                </span>
                <StatusBadge value={client.status} />
              </div>
              <p className="mt-4 text-xs font-bold text-gold-dark">{client.clientNumber}</p>
              <h2 className="text-lg font-black text-navy dark:text-white">{client.name}</h2>
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                <Mail className="size-4" />
                {client.primaryContact?.email || 'No email'}
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Manager:{' '}
                {client.accountManager
                  ? `${client.accountManager.firstName} ${client.accountManager.lastName}`
                  : 'Unassigned'}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {client.services?.map((service) => (
                  <span
                    key={service}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-800"
                  >
                    {service}
                  </span>
                ))}
              </div>
              {canManage && (
                <select
                  className={`${inputClass} mt-4 py-2`}
                  value={client.status}
                  onChange={(e) => changeStatus(client, e.target.value)}
                  disabled={busy}
                >
                  <option value="active">Active</option>
                  <option value="on_hold">On hold</option>
                  <option value="inactive">Inactive</option>
                </select>
              )}
              {(canManage || canArchive) && (
                <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {canManage && (
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
                      onClick={() => {
                        setEditing(client);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" /> Edit
                    </button>
                  )}
                  {canArchive && (
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-900 dark:text-red-300"
                      disabled={busy}
                      onClick={() => archive(client)}
                    >
                      <Archive className="size-3.5" /> Archive
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No clients found"
          description="Convert a qualified lead or create a client directly."
        />
      )}
      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit client' : 'Create client'}
        size="max-w-3xl"
      >
        <ClientForm
          key={editing?._id ?? 'create'}
          initial={editing}
          employees={employees}
          departments={departments}
          onSubmit={save}
          busy={busy}
        />
      </Modal>
    </div>
  );
}
