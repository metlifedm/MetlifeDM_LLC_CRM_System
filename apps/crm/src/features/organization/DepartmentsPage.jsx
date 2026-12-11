import { Archive, BriefcaseBusiness, Building2, Pencil, Plus, Search } from 'lucide-react';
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
import { departmentsApi, employeesApi } from './organization.service.js';

function DepartmentForm({ initial, managers, onSubmit, busy }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    code: initial?.code || '',
    description: initial?.description || '',
    manager: initial?.manager?._id || '',
    status: initial?.status || 'active',
  });
  function submit(event) {
    event.preventDefault();
    onSubmit({
      ...form,
      manager: form.manager || undefined,
      description: form.description || undefined,
    });
  }
  return (
    <form className="space-y-5" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Department name">
          <input
            className={inputClass}
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Code">
          <input
            className={inputClass}
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="ENG"
          />
        </Field>
        <Field label="Department manager">
          <select
            className={inputClass}
            value={form.manager}
            onChange={(e) => setForm({ ...form, manager: e.target.value })}
          >
            <option value="">Unassigned</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {manager.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select
            className={inputClass}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>
      <Field label="Description">
        <textarea
          className={`${inputClass} min-h-28 resize-y`}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </Field>
      <button
        className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-60"
        disabled={busy}
      >
        {busy ? 'Saving…' : initial ? 'Save department' : 'Create department'}
      </button>
    </form>
  );
}

function DesignationsPanel({ department, canManage, onClose }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: '', code: '', level: 1 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const data = await departmentsApi.designations(department._id);
      setItems(data.designations);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }, [department._id]);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function create(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await departmentsApi.createDesignation(department._id, {
        ...form,
        level: Number(form.level),
        status: 'active',
      });
      setForm({ name: '', code: '', level: 1 });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function toggle(item) {
    setBusy(true);
    try {
      await departmentsApi.updateDesignation(item._id, {
        status: item.status === 'active' ? 'inactive' : 'active',
      });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`${department.name} designations`}
      description="Define the job levels available inside this department."
    >
      <ErrorBanner message={error} />
      {canManage && (
        <form
          className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-[1fr_0.7fr_90px_auto] dark:bg-slate-800/60"
          onSubmit={create}
        >
          <input
            className={`${inputClass} mt-0`}
            required
            placeholder="Designation name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className={`${inputClass} mt-0`}
            required
            placeholder="Code"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <input
            className={`${inputClass} mt-0`}
            type="number"
            min="1"
            max="100"
            value={form.level}
            onChange={(e) => setForm({ ...form, level: e.target.value })}
          />
          <button
            className="rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white"
            disabled={busy}
          >
            <Plus className="mx-auto size-4" />
          </button>
        </form>
      )}
      <div className="mt-5 space-y-2">
        {busy && !items.length ? (
          <LoadingState />
        ) : items.length ? (
          items.map((item) => (
            <div
              key={item._id}
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"
            >
              <div>
                <p className="font-bold text-slate-800 dark:text-white">{item.name}</p>
                <p className="text-xs text-slate-500">
                  {item.code} · Level {item.level}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={item.status} />
                {canManage && (
                  <button
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold dark:border-slate-700"
                    type="button"
                    onClick={() => toggle(item)}
                  >
                    {item.status === 'active' ? 'Disable' : 'Enable'}
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <EmptyState
            title="No designations"
            description="Create the first job designation for this department."
          />
        )}
      </div>
    </Modal>
  );
}

export function DepartmentsPage() {
  const user = useSelector((state) => state.auth.user);
  const canManage = user.role === 'ceo';
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [designationsFor, setDesignationsFor] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [departmentData, peopleData] = await Promise.all([
        departmentsApi.list({ search }),
        canManage
          ? employeesApi.list({ role: 'supervisor', limit: 100 })
          : Promise.resolve({ employees: [] }),
      ]);
      setDepartments(departmentData.departments);
      setManagers(peopleData.employees);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [canManage, search]);
  useEffect(() => {
    const timer = window.setTimeout(load, 200);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function save(payload) {
    setBusy(true);
    try {
      if (editing) await departmentsApi.update(editing._id, payload);
      else await departmentsApi.create(payload);
      setEditing(null);
      setFormOpen(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function archive(department) {
    if (
      !window.confirm(
        `Archive ${department.name}? Its teams and designations will also be archived.`,
      )
    )
      return;
    setBusy(true);
    try {
      await departmentsApi.archive(department._id);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="Departments"
        description="Structure the company, assign department managers, and maintain job designations."
        action={
          canManage ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" />
              New department
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          className={`${inputClass} mt-0 pl-9`}
          placeholder="Search departments"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : departments.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((department) => (
            <article
              key={department._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-navy/5 text-navy dark:bg-slate-800 dark:text-gold">
                  <Building2 className="size-5" />
                </span>
                <StatusBadge value={department.status} />
              </div>
              <h2 className="mt-4 text-lg font-black text-navy dark:text-white">
                {department.name}
              </h2>
              <p className="text-xs font-bold uppercase tracking-wider text-gold-dark">
                {department.code}
              </p>
              <p className="mt-3 min-h-10 text-sm leading-5 text-slate-500">
                {department.description || 'No department description provided.'}
              </p>
              <div className="mt-5 grid grid-cols-3 gap-2 border-y border-slate-100 py-4 text-center dark:border-slate-800">
                <div>
                  <p className="text-lg font-black text-navy dark:text-white">
                    {department.employeeCount}
                  </p>
                  <p className="text-[10px] uppercase text-slate-500">People</p>
                </div>
                <div>
                  <p className="text-lg font-black text-navy dark:text-white">
                    {department.teamCount}
                  </p>
                  <p className="text-[10px] uppercase text-slate-500">Teams</p>
                </div>
                <div>
                  <p className="text-lg font-black text-navy dark:text-white">
                    {department.designationCount}
                  </p>
                  <p className="text-[10px] uppercase text-slate-500">Roles</p>
                </div>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                Manager:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {department.manager
                    ? `${department.manager.firstName} ${department.manager.lastName}`
                    : 'Unassigned'}
                </span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
                  onClick={() => setDesignationsFor(department)}
                >
                  <BriefcaseBusiness className="size-3.5" />
                  Designations
                </button>
                {canManage && (
                  <>
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
                      onClick={() => {
                        setEditing(department);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </button>
                    <button
                      className="ml-auto grid size-8 place-items-center rounded-lg text-red-600 hover:bg-red-50"
                      onClick={() => archive(department)}
                      disabled={busy}
                    >
                      <Archive className="size-4" />
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </section>
      ) : (
        <EmptyState
          title="No departments found"
          description={
            canManage
              ? 'Create the first department to begin organizing employees and teams.'
              : 'No departments are assigned to your account.'
          }
        />
      )}
      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit department' : 'Create department'}
      >
        <DepartmentForm
          key={editing?._id || 'new'}
          initial={editing}
          managers={managers}
          onSubmit={save}
          busy={busy}
        />
      </Modal>
      {designationsFor && (
        <DesignationsPanel
          department={designationsFor}
          canManage={canManage}
          onClose={() => setDesignationsFor(null)}
        />
      )}
    </div>
  );
}
