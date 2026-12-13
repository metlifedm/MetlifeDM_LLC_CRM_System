import { Archive, Clock3, MessageSquarePlus, Pencil, Plus, Search, TimerReset } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/OrganizationUI.jsx';
import { employeesApi } from '../organization/organization.service.js';
import { projectsApi, tasksApi } from './work.service.js';

const statuses = ['todo', 'in_progress', 'submitted', 'approved', 'rejected', 'revision'];
function taskDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

function TaskForm({ initial, projects, reviewers, onSubmit, busy }) {
  const [form, setForm] = useState(() => ({
    title: initial?.title ?? '',
    project: initial?.project?._id ?? '',
    description: initial?.description ?? '',
    assignedTo: initial?.assignedTo?.map((assignee) => assignee._id) ?? [],
    reviewer: initial?.reviewer?._id ?? '',
    priority: initial?.priority ?? 'medium',
    startDate: taskDate(initial?.startDate),
    deadline: taskDate(initial?.deadline),
    progress: initial?.progress ?? 0,
    checklist: initial?.checklist?.map((item) => item.text).join(', ') ?? '',
  }));
  const project = projects.find((p) => p._id === form.project);
  const members = project
    ? [project.manager, ...(project.members || [])]
        .filter(Boolean)
        .filter((v, i, a) => a.findIndex((x) => x._id === v._id) === i)
    : [];
  function submit(e) {
    e.preventDefault();
    onSubmit({
      title: form.title,
      project: form.project,
      description: form.description || undefined,
      assignedTo: form.assignedTo,
      reviewer: form.reviewer || (initial ? null : undefined),
      priority: form.priority,
      startDate: form.startDate || (initial ? null : undefined),
      deadline: form.deadline || (initial ? null : undefined),
      progress: Number(form.progress),
      checklist: form.checklist
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .map((text) => ({
          text,
          completed: initial?.checklist?.find((item) => item.text === text)?.completed ?? false,
        })),
    });
  }
  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Task title">
          <input
            className={inputClass}
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </Field>
        <Field label="Project">
          <select
            className={inputClass}
            required
            value={form.project}
            onChange={(e) => setForm({ ...form, project: e.target.value, assignedTo: [] })}
          >
            <option value="">Select project</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Employee assignee"
          hint="CEO assignments automatically include the project's supervisor for oversight."
        >
          <select
            className={`${inputClass} min-h-28`}
            required
            multiple
            value={form.assignedTo}
            onChange={(e) =>
              setForm({
                ...form,
                assignedTo: [...e.target.selectedOptions].map((option) => option.value),
              })
            }
          >
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.firstName} {m.lastName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Reviewer">
          <select
            className={inputClass}
            value={form.reviewer}
            onChange={(e) => setForm({ ...form, reviewer: e.target.value })}
          >
            <option value="">Project manager</option>
            {initial?.reviewer &&
              !reviewers.some((reviewer) => reviewer.id === initial.reviewer._id) && (
                <option value={initial.reviewer._id}>
                  {initial.reviewer.firstName} {initial.reviewer.lastName}
                </option>
              )}
            {reviewers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select
            className={inputClass}
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value })}
          >
            {['low', 'medium', 'high', 'urgent'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Deadline">
          <input
            className={inputClass}
            type="date"
            value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })}
          />
        </Field>
        <Field label="Start date">
          <input
            className={inputClass}
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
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
      </div>
      <Field label="Description">
        <textarea
          className={`${inputClass} min-h-24`}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </Field>
      <Field label="Checklist items" hint="Comma-separated">
        <input
          className={inputClass}
          value={form.checklist}
          onChange={(e) => setForm({ ...form, checklist: e.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        {busy ? 'Saving…' : initial ? 'Save task' : 'Create task'}
      </button>
    </form>
  );
}

export function TasksPage() {
  const user = useSelector((s) => s.auth.user);
  const canCreate = user.role !== 'employee';
  const canReview = user.role !== 'employee';
  const canArchive = user.role === 'ceo';
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [comment, setComment] = useState('');
  const [minutes, setMinutes] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, p, e] = await Promise.all([
        tasksApi.list({ search, limit: 100 }),
        projectsApi.list({ limit: 100 }),
        canCreate
          ? employeesApi.list({ role: 'supervisor', limit: 100 })
          : Promise.resolve({ employees: [] }),
      ]);
      setTasks(t.tasks);
      setProjects(p.projects);
      setReviewers(e.employees);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canCreate, search]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  async function save(payload) {
    setBusy(true);
    try {
      if (editing) await tasksApi.update(editing._id, payload);
      else await tasksApi.create({ ...payload, status: 'todo' });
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
    if (!window.confirm(`Archive ${selected.title}? It will be removed from active task boards.`))
      return;
    setBusy(true);
    try {
      await tasksApi.archive(selected._id);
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
    try {
      const d = await tasksApi.get(id);
      setSelected(d.task);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function transition(status) {
    setBusy(true);
    try {
      const d = await tasksApi.transition(selected._id, status);
      setSelected(d.task);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function addComment() {
    if (!comment.trim()) return;
    setBusy(true);
    try {
      const d = await tasksApi.comment(selected._id, comment);
      setSelected(d.task);
      setComment('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function logTime() {
    if (!minutes) return;
    setBusy(true);
    try {
      const d = await tasksApi.logTime(selected._id, { minutes: Number(minutes) });
      setSelected(d.task);
      setMinutes('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const grouped = useMemo(
    () => Object.fromEntries(statuses.map((s) => [s, tasks.filter((t) => t.status === s)])),
    [tasks],
  );
  const actions = selected
    ? selected.status === 'todo'
      ? ['in_progress']
      : selected.status === 'in_progress'
        ? ['submitted']
        : selected.status === 'submitted' && canReview
          ? ['approved', 'rejected', 'revision']
          : ['rejected', 'revision'].includes(selected.status)
            ? ['in_progress']
            : []
    : [];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Tasks"
        description="Assign work, track checklists and time, submit deliverables, and complete supervisor reviews."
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
              New task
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
          placeholder="Search tasks"
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : tasks.length ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {statuses.map((status) => (
            <section
              key={status}
              className="w-72 shrink-0 rounded-2xl bg-slate-100/80 p-3 dark:bg-slate-900"
            >
              <header className="mb-3 flex justify-between px-1">
                <h2 className="text-xs font-black uppercase tracking-wider">
                  {status.replaceAll('_', ' ')}
                </h2>
                <span className="text-xs font-bold">{grouped[status].length}</span>
              </header>
              <div className="space-y-3">
                {grouped[status].map((task) => (
                  <button
                    key={task._id}
                    className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm dark:border-slate-800 dark:bg-slate-800"
                    onClick={() => open(task._id)}
                  >
                    <div className="flex justify-between">
                      <span className="text-xs font-bold text-gold-dark">{task.taskNumber}</span>
                      <span
                        className={`text-[10px] font-black uppercase ${task.priority === 'urgent' ? 'text-red-600' : 'text-slate-500'}`}
                      >
                        {task.priority}
                      </span>
                    </div>
                    <h3 className="mt-1 font-bold text-navy dark:text-white">{task.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">{task.project?.name}</p>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span>{task.assignedTo?.map((a) => a.firstName).join(', ')}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="size-3" />
                        {task.deadline ? new Date(task.deadline).toLocaleDateString() : '—'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No tasks found"
          description="Create a task inside a project or adjust your search."
        />
      )}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit task' : 'Create task'}
        size="max-w-3xl"
      >
        <TaskForm
          key={editing?._id ?? 'create'}
          initial={editing}
          projects={projects}
          reviewers={reviewers}
          onSubmit={save}
          busy={busy}
        />
      </Modal>
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Task details"
        size="max-w-3xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gold-dark">{selected.taskNumber}</span>
                  <StatusBadge value={selected.status} />
                </div>
                <h3 className="mt-1 text-2xl font-black text-navy dark:text-white">
                  {selected.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selected.project?.name} · Assigned to{' '}
                  {selected.assignedTo?.map((a) => a.firstName).join(', ')}
                </p>
              </div>
              {canCreate && (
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
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
              {selected.description || 'No description.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {actions.map((a) => (
                <button
                  key={a}
                  className={`rounded-xl px-4 py-2 text-sm font-bold text-white ${a === 'approved' ? 'bg-emerald-700' : a === 'rejected' ? 'bg-red-700' : 'bg-navy'}`}
                  onClick={() => transition(a)}
                  disabled={busy}
                >
                  {a.replaceAll('_', ' ')}
                </button>
              ))}
            </div>
            <div>
              <h4 className="font-bold">Checklist</h4>
              <div className="mt-2 space-y-2">
                {selected.checklist?.map((item) => (
                  <label
                    key={item._id}
                    className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-800"
                  >
                    <input type="checkbox" checked={item.completed} readOnly />
                    {item.text}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h4 className="font-bold">Comments</h4>
                <div className="mt-2 max-h-36 space-y-2 overflow-y-auto">
                  {selected.comments?.map((c) => (
                    <div
                      key={c._id}
                      className="rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-800"
                    >
                      {c.content}
                      <p className="text-xs text-slate-400">{c.author?.firstName}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    className={`${inputClass} mt-0`}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add comment"
                  />
                  <button
                    className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white"
                    onClick={addComment}
                  >
                    <MessageSquarePlus className="size-4" />
                  </button>
                </div>
              </div>
              <div>
                <h4 className="font-bold">Time tracking</h4>
                <p className="mt-2 text-sm text-slate-500">
                  Logged: {selected.timeEntries?.reduce((sum, e) => sum + e.minutes, 0) || 0}{' '}
                  minutes
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    className={`${inputClass} mt-0`}
                    type="number"
                    min="1"
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    placeholder="Minutes"
                  />
                  <button
                    className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white"
                    onClick={logTime}
                  >
                    <TimerReset className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
