import {
  Archive,
  CalendarDays,
  CircleDollarSign,
  Pencil,
  Plus,
  Search,
  Target,
} from 'lucide-react';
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
import { departmentsApi, employeesApi, teamsApi } from '../organization/organization.service.js';
import { ProjectContributions } from './ProjectContributions.jsx';
import { clientsApi, projectsApi } from './work.service.js';

function dateValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export function ProjectForm({
  initial,
  clients,
  employees,
  departments,
  teams,
  onSubmit,
  busy,
  currentUser,
}) {
  const [form, setForm] = useState(() => ({
    name: initial?.name ?? '',
    client: initial?.client?._id ?? '',
    serviceCategory: initial?.serviceCategory ?? '',
    description: initial?.description ?? '',
    objectives: initial?.objectives?.join(', ') ?? '',
    startDate: dateValue(initial?.startDate),
    deadline: dateValue(initial?.deadline),
    budget: initial?.budget ?? '',
    manager: initial?.manager?._id ?? currentUser.id,
    department: initial?.department?._id ?? '',
    team: initial?.team?._id ?? '',
    members: initial?.members?.map((member) => member._id) ?? [],
    progress: initial?.progress ?? 0,
    status: initial?.status ?? 'planning',
  }));
  function submit(e) {
    e.preventDefault();
    onSubmit({
      ...form,
      description: form.description || undefined,
      objectives: form.objectives
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
      startDate: form.startDate || (initial ? null : undefined),
      deadline: form.deadline || (initial ? null : undefined),
      budget: Number(form.budget || 0),
      currency: 'USD',
      department: form.department || (initial ? null : undefined),
      team: form.team || (initial ? null : undefined),
      members: [...new Set([...form.members, form.manager])],
      progress: Number(form.progress),
      status: form.status,
    });
  }
  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name">
          <input
            className={inputClass}
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Client">
          <select
            className={inputClass}
            required
            value={form.client}
            onChange={(e) => setForm({ ...form, client: e.target.value })}
          >
            <option value="">Select client</option>
            {clients.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Service category">
          <input
            className={inputClass}
            required
            value={form.serviceCategory}
            onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}
          />
        </Field>
        <Field label="Project manager">
          <select
            className={inputClass}
            required
            value={form.manager}
            onChange={(e) => setForm({ ...form, manager: e.target.value })}
          >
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
        <Field label="Team">
          <select
            className={inputClass}
            value={form.team}
            onChange={(e) => setForm({ ...form, team: e.target.value })}
          >
            <option value="">No team</option>
            {teams.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Start date">
          <input
            className={inputClass}
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
        </Field>
        <Field label="Deadline">
          <input
            className={inputClass}
            type="date"
            value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })}
          />
        </Field>
        <Field label="Budget">
          <input
            className={inputClass}
            type="number"
            min="0"
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: e.target.value })}
          />
        </Field>
        <Field label="Progress">
          <input
            className={inputClass}
            type="number"
            min="0"
            max="100"
            value={form.progress}
            onChange={(e) => setForm({ ...form, progress: e.target.value })}
          />
        </Field>
        <Field label="Status">
          <select
            className={inputClass}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            {['planning', 'active', 'on_hold', 'review', 'completed', 'cancelled'].map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Project members">
          <select
            className={`${inputClass} min-h-28`}
            multiple
            value={form.members}
            onChange={(e) =>
              setForm({ ...form, members: [...e.target.selectedOptions].map((o) => o.value) })
            }
          >
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Objectives" hint="Comma-separated">
        <input
          className={inputClass}
          value={form.objectives}
          onChange={(e) => setForm({ ...form, objectives: e.target.value })}
        />
      </Field>
      <Field label="Description">
        <textarea
          className={`${inputClass} min-h-24`}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        {busy ? 'Saving…' : initial ? 'Save project' : 'Create project'}
      </button>
    </form>
  );
}

export function ProjectsPage() {
  const user = useSelector((state) => state.auth.user);
  const canManage = user.role !== 'employee';
  const canArchive = user.role === 'ceo';
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [projectTab, setProjectTab] = useState('overview');
  const [contributions, setContributions] = useState({
    contributions: [],
    summary: { count: 0, totalMinutes: 0, contributorCount: 0, visibility: 'self' },
    pagination: { page: 1, pages: 1, total: 0 },
  });
  const [contributionsLoading, setContributionsLoading] = useState(false);
  const [contributionsLoadingMore, setContributionsLoadingMore] = useState(false);
  const [milestone, setMilestone] = useState({ title: '', dueDate: '' });
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, c, e, d, t] = await Promise.all([
        projectsApi.list({ search, limit: 100 }),
        clientsApi.list({ limit: 100 }),
        employeesApi.list({ limit: 100 }),
        departmentsApi.list(),
        teamsApi.list(),
      ]);
      setProjects(p.projects);
      setClients(c.clients);
      setEmployees(e.employees);
      setDepartments(d.departments);
      setTeams(t.teams);
    } catch (err) {
      setError(err.message);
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
      if (editing) await projectsApi.update(editing._id, payload);
      else await projectsApi.create(payload);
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
    if (
      !window.confirm(
        `Archive ${selected.name}? Its active tasks will also be archived and hidden from employees.`,
      )
    )
      return;
    setBusy(true);
    try {
      await projectsApi.archive(selected._id);
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function open(id) {
    setBusy(true);
    setContributionsLoading(true);
    setProjectTab('overview');
    try {
      const [d, contributionData] = await Promise.all([
        projectsApi.get(id),
        projectsApi.contributions(id, { limit: 100 }),
      ]);
      setSelected(d.project);
      setContributions(contributionData);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      setContributionsLoading(false);
    }
  }
  async function addContribution(payload) {
    setBusy(true);
    try {
      await projectsApi.addContribution(selected._id, payload);
      const contributionData = await projectsApi.contributions(selected._id, { limit: 100 });
      setContributions(contributionData);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function loadMoreContributions() {
    if (!selected || contributions.pagination.page >= contributions.pagination.pages) return;
    setContributionsLoadingMore(true);
    try {
      const next = await projectsApi.contributions(selected._id, {
        page: contributions.pagination.page + 1,
        limit: 100,
      });
      setContributions((current) => ({
        ...next,
        contributions: [...current.contributions, ...next.contributions],
      }));
    } catch (e) {
      setError(e.message);
    } finally {
      setContributionsLoadingMore(false);
    }
  }
  async function update(body) {
    setBusy(true);
    try {
      const d = await projectsApi.update(selected._id, body);
      setSelected(d.project);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function addMilestone(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await projectsApi.addMilestone(selected._id, {
        title: milestone.title,
        dueDate: milestone.dueDate || undefined,
        status: 'pending',
      });
      setSelected(d.project);
      setMilestone({ title: '', dueDate: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Projects"
        description="Manage client engagements, budgets, teams, milestones, deadlines, progress, and completion."
        action={
          canManage ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              onClick={() => {
                setEditing(null);
                setCreateOpen(true);
              }}
            >
              <Plus className="size-4" />
              New project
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
          placeholder="Search projects"
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : projects.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <button
              key={p._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              onClick={() => open(p._id)}
            >
              <div className="flex justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-navy text-gold">
                  <Target className="size-5" />
                </span>
                <StatusBadge value={p.status} />
              </div>
              <p className="mt-4 text-xs font-bold text-gold-dark">{p.projectNumber}</p>
              <h2 className="text-lg font-black text-navy dark:text-white">{p.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {p.client?.name} · {p.serviceCategory}
              </p>
              <div className="mt-4 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-gold" style={{ width: `${p.progress}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>{p.progress}% complete</span>
                <span>
                  {p.deadline ? new Date(p.deadline).toLocaleDateString() : 'No deadline'}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No projects found"
          description="Create a project for an active client."
        />
      )}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit project' : 'Create project'}
        size="max-w-3xl"
      >
        <ProjectForm
          key={editing?._id ?? 'create'}
          initial={editing}
          clients={clients}
          employees={employees}
          departments={departments}
          teams={teams}
          onSubmit={save}
          busy={busy}
          currentUser={user}
        />
      </Modal>
      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setProjectTab('overview');
        }}
        title="Project details"
        size="max-w-5xl"
      >
        {selected && (
          <div className="space-y-5">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-gold-dark">{selected.projectNumber}</p>
                  <h3 className="text-2xl font-black text-navy dark:text-white">{selected.name}</h3>
                  <p className="text-sm text-slate-500">
                    {selected.client?.name} · Managed by {selected.manager?.firstName}{' '}
                    {selected.manager?.lastName}
                  </p>
                </div>
                {canManage && (
                  <div className="flex gap-2">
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
            </div>
            <div className="flex gap-1 border-b border-slate-200 dark:border-slate-700">
              <button
                className={`border-b-2 px-4 py-3 text-sm font-bold ${
                  projectTab === 'overview'
                    ? 'border-gold text-navy dark:text-white'
                    : 'border-transparent text-slate-500'
                }`}
                onClick={() => setProjectTab('overview')}
              >
                Project overview
              </button>
              <button
                className={`border-b-2 px-4 py-3 text-sm font-bold ${
                  projectTab === 'contributions'
                    ? 'border-gold text-navy dark:text-white'
                    : 'border-transparent text-slate-500'
                }`}
                onClick={() => setProjectTab('contributions')}
              >
                Contribution logs ({contributions.summary?.count ?? 0})
              </button>
            </div>
            {projectTab === 'overview' ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Info
                    icon={CircleDollarSign}
                    label="Budget"
                    value={`$${Number(selected.budget).toLocaleString()}`}
                  />
                  <Info
                    icon={CalendarDays}
                    label="Deadline"
                    value={
                      selected.deadline
                        ? new Date(selected.deadline).toLocaleDateString()
                        : 'Not set'
                    }
                  />
                  <Info icon={Target} label="Progress" value={`${selected.progress}%`} />
                </div>
                {canManage && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Progress">
                      <input
                        className={inputClass}
                        type="number"
                        min="0"
                        max="100"
                        value={selected.progress}
                        onChange={(e) => update({ progress: Number(e.target.value) })}
                      />
                    </Field>
                    <Field label="Status">
                      <select
                        className={inputClass}
                        value={selected.status}
                        onChange={(e) => update({ status: e.target.value })}
                      >
                        {['planning', 'active', 'on_hold', 'review', 'completed', 'cancelled'].map(
                          (v) => (
                            <option key={v}>{v}</option>
                          ),
                        )}
                      </select>
                    </Field>
                  </div>
                )}
                <div>
                  <h4 className="font-bold">Milestones</h4>
                  <div className="mt-2 space-y-2">
                    {selected.milestones?.map((m) => (
                      <div
                        key={m._id}
                        className="flex justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                      >
                        <span className="text-sm font-semibold">{m.title}</span>
                        <StatusBadge value={m.status} />
                      </div>
                    ))}
                  </div>
                  {canManage && (
                    <form className="mt-3 flex gap-2" onSubmit={addMilestone}>
                      <input
                        className={`${inputClass} mt-0`}
                        required
                        placeholder="Milestone title"
                        value={milestone.title}
                        onChange={(e) => setMilestone({ ...milestone, title: e.target.value })}
                      />
                      <input
                        className={`${inputClass} mt-0 w-44`}
                        type="date"
                        value={milestone.dueDate}
                        onChange={(e) => setMilestone({ ...milestone, dueDate: e.target.value })}
                      />
                      <button className="rounded-xl bg-navy px-4 text-white">
                        <Plus className="size-4" />
                      </button>
                    </form>
                  )}
                </div>
              </>
            ) : (
              <ProjectContributions
                data={contributions}
                loading={contributionsLoading}
                loadingMore={contributionsLoadingMore}
                busy={busy}
                canLog={user.role === 'employee' || user.role === 'supervisor'}
                onAdd={addContribution}
                onLoadMore={loadMoreContributions}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
function Info({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <Icon className="size-4 text-gold-dark" />
      <p className="mt-2 text-xs text-slate-500">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}
