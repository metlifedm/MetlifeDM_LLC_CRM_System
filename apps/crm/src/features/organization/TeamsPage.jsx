import { Archive, Pencil, Plus, Search, UserMinus, UsersRound } from 'lucide-react';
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
import { departmentsApi, employeesApi, teamsApi } from './organization.service.js';

function TeamForm({ initial, departments, supervisors, onSubmit, busy, canMove }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    code: initial?.code || '',
    description: initial?.description || '',
    department: initial?.department?._id || initial?.department || '',
    supervisor: initial?.supervisor?._id || '',
    status: initial?.status || 'active',
  });
  function submit(event) {
    event.preventDefault();
    const payload = {
      ...form,
      supervisor: form.supervisor || undefined,
      description: form.description || undefined,
    };
    if (initial && !canMove) delete payload.department;
    onSubmit(payload);
  }
  return (
    <form className="space-y-5" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Team name">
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
          />
        </Field>
        <Field label="Department">
          <select
            className={inputClass}
            required
            disabled={Boolean(initial) && !canMove}
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          >
            <option value="">Select department</option>
            {departments.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Supervisor">
          <select
            className={inputClass}
            value={form.supervisor}
            onChange={(e) => setForm({ ...form, supervisor: e.target.value })}
          >
            <option value="">Unassigned</option>
            {supervisors.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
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
          className={`${inputClass} min-h-28`}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </Field>
      <button
        className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-60"
        disabled={busy}
      >
        {busy ? 'Saving…' : initial ? 'Save team' : 'Create team'}
      </button>
    </form>
  );
}

function TeamDetails({ team, canManage, candidates, onAdd, onRemove, onEdit, onArchive, busy }) {
  const [selected, setSelected] = useState([]);
  const available = candidates.filter(
    (employee) => !team.members.some((member) => member._id === employee.id),
  );
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-navy text-gold">
          <UsersRound className="size-6" />
        </span>
        <div>
          <h3 className="text-xl font-black text-navy dark:text-white">{team.name}</h3>
          <p className="text-sm text-slate-500">
            {team.code} · {team.department?.name}
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {team.description || 'No team description provided.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800">
          <strong>{team.memberCount}</strong> members
        </span>
        <span className="rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800">
          Supervisor:{' '}
          <strong>
            {team.supervisor
              ? `${team.supervisor.firstName} ${team.supervisor.lastName}`
              : 'Unassigned'}
          </strong>
        </span>
      </div>
      {canManage && available.length > 0 && (
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
          <p className="text-sm font-bold text-slate-800 dark:text-white">Add department members</p>
          <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">
            {available.map((employee) => (
              <label
                key={employee.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(employee.id)}
                  onChange={(e) =>
                    setSelected((current) =>
                      e.target.checked
                        ? [...current, employee.id]
                        : current.filter((id) => id !== employee.id),
                    )
                  }
                />
                <span className="text-sm">
                  {employee.fullName}{' '}
                  <span className="text-slate-500">· {employee.jobTitle || employee.role}</span>
                </span>
              </label>
            ))}
          </div>
          <button
            className="mt-3 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            disabled={!selected.length || busy}
            onClick={() => onAdd(selected).then(() => setSelected([]))}
          >
            Add selected
          </button>
        </div>
      )}
      <div>
        <h4 className="text-sm font-bold text-slate-800 dark:text-white">Current members</h4>
        <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
          {team.members.length ? (
            team.members.map((member) => (
              <div key={member._id} className="flex items-center justify-between p-3">
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-white">
                    {member.firstName} {member.lastName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {member.employeeId || member.email} · {member.jobTitle || 'No title'}
                  </p>
                </div>
                {canManage && (
                  <button
                    className="grid size-8 place-items-center rounded-lg text-red-600 hover:bg-red-50"
                    onClick={() => onRemove(member._id)}
                    title="Remove member"
                  >
                    <UserMinus className="size-4" />
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="p-5 text-center text-sm text-slate-500">
              No employees are assigned to this team.
            </p>
          )}
        </div>
      </div>
      {canManage && (
        <div className="flex gap-3">
          <button
            className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
            onClick={onEdit}
          >
            <Pencil className="size-4" />
            Edit team
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700"
            onClick={onArchive}
          >
            <Archive className="size-4" />
            Archive
          </button>
        </div>
      )}
    </div>
  );
}

export function TeamsPage() {
  const user = useSelector((state) => state.auth.user);
  const canManage = user.role !== 'employee';
  const [teams, setTeams] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [supervisors, setSupervisors] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [teamData, departmentData, supervisorData] = await Promise.all([
        teamsApi.list({ search, department }),
        departmentsApi.list(),
        canManage
          ? employeesApi.list({ role: 'supervisor', limit: 100 })
          : Promise.resolve({ employees: [] }),
      ]);
      setTeams(teamData.teams);
      setDepartments(departmentData.departments);
      setSupervisors(supervisorData.employees);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [canManage, department, search]);
  useEffect(() => {
    const timer = window.setTimeout(load, 200);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function save(payload) {
    setBusy(true);
    try {
      if (editing) await teamsApi.update(editing._id, payload);
      else await teamsApi.create(payload);
      setFormOpen(false);
      setEditing(null);
      await load();
      if (selected) await openTeam(selected._id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function openTeam(id) {
    setBusy(true);
    try {
      const data = await teamsApi.get(id);
      setSelected(data.team);
      const people = await employeesApi.list({ department: data.team.department._id, limit: 100 });
      setCandidates(people.employees);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function addMembers(ids) {
    setBusy(true);
    try {
      await teamsApi.addMembers(selected._id, { employeeIds: ids, setPrimary: false });
      await openTeam(selected._id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function removeMember(id) {
    if (!window.confirm('Remove this employee from the team?')) return;
    setBusy(true);
    try {
      await teamsApi.removeMember(selected._id, id);
      await openTeam(selected._id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!window.confirm(`Archive ${selected.name} and remove its member allocations?`)) return;
    setBusy(true);
    try {
      await teamsApi.archive(selected._id);
      setSelected(null);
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
        title="Teams"
        description="Create department teams, assign supervisors, and manage employee allocation."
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
              New team
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      <section className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            className={`${inputClass} mt-0 pl-9`}
            placeholder="Search teams"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={`${inputClass} mt-0 sm:w-56`}
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="">All departments</option>
          {departments.map((item) => (
            <option key={item._id} value={item._id}>
              {item.name}
            </option>
          ))}
        </select>
      </section>
      {loading ? (
        <LoadingState />
      ) : teams.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (
            <button
              key={team._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              onClick={() => openTeam(team._id)}
            >
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-navy text-gold">
                  <UsersRound className="size-5" />
                </span>
                <StatusBadge value={team.status} />
              </div>
              <h2 className="mt-4 text-lg font-black text-navy dark:text-white">{team.name}</h2>
              <p className="text-xs font-bold uppercase tracking-wider text-gold-dark">
                {team.code}
              </p>
              <p className="mt-3 text-sm text-slate-500">{team.department?.name}</p>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800">
                <span>{team.memberCount} members</span>
                <span>
                  {team.supervisor
                    ? `${team.supervisor.firstName} ${team.supervisor.lastName}`
                    : 'No supervisor'}
                </span>
              </div>
            </button>
          ))}
        </section>
      ) : (
        <EmptyState
          title="No teams found"
          description={
            canManage
              ? 'Create a team inside an active department.'
              : 'You have not been allocated to a team.'
          }
        />
      )}
      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit team' : 'Create team'}
      >
        <TeamForm
          key={editing?._id || 'new'}
          initial={editing}
          departments={departments}
          supervisors={supervisors}
          onSubmit={save}
          busy={busy}
          canMove={user.role === 'ceo'}
        />
      </Modal>
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Team details"
        size="max-w-3xl"
      >
        {selected && (
          <TeamDetails
            team={selected}
            canManage={canManage}
            candidates={candidates}
            onAdd={addMembers}
            onRemove={removeMember}
            onEdit={() => {
              setEditing(selected);
              setSelected(null);
              setFormOpen(true);
            }}
            onArchive={archive}
            busy={busy}
          />
        )}
      </Modal>
    </div>
  );
}
