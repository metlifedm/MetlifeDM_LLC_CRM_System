import { Archive, Megaphone, Plus } from 'lucide-react';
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
import { departmentsApi, teamsApi } from '../organization/organization.service.js';
import { communicationApi } from './communication.service.js';

function AnnouncementForm({ role, departments, teams, onSubmit, busy }) {
  const [form, setForm] = useState({
    title: '',
    body: '',
    audience: role === 'ceo' ? 'company' : 'departments',
    departments: [],
    teams: [],
    roles: [],
    priority: 'normal',
    pinned: false,
    expiresAt: '',
  });
  const multipleValues = (event) =>
    Array.from(event.target.selectedOptions, (option) => option.value);
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          ...form,
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
        });
      }}
    >
      <Field label="Title">
        <input
          className={inputClass}
          required
          value={form.title}
          onChange={(event) => setForm({ ...form, title: event.target.value })}
        />
      </Field>
      <Field label="Message">
        <textarea
          className={inputClass}
          required
          rows="6"
          value={form.body}
          onChange={(event) => setForm({ ...form, body: event.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Audience">
          <select
            className={inputClass}
            value={form.audience}
            onChange={(event) => setForm({ ...form, audience: event.target.value })}
          >
            {role === 'ceo' && <option value="company">Entire company</option>}
            <option value="departments">Departments</option>
            <option value="teams">Teams</option>
            {role === 'ceo' && <option value="roles">Roles</option>}
          </select>
        </Field>
        <Field label="Priority">
          <select
            className={inputClass}
            value={form.priority}
            onChange={(event) => setForm({ ...form, priority: event.target.value })}
          >
            <option value="normal">Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </select>
        </Field>
      </div>
      {form.audience === 'departments' && (
        <Field label="Departments" hint="Hold Ctrl/Cmd to select multiple">
          <select
            className={`${inputClass} min-h-32`}
            multiple
            required
            value={form.departments}
            onChange={(event) => setForm({ ...form, departments: multipleValues(event) })}
          >
            {departments.map((department) => (
              <option key={department._id} value={department._id}>
                {department.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {form.audience === 'teams' && (
        <Field label="Teams" hint="Hold Ctrl/Cmd to select multiple">
          <select
            className={`${inputClass} min-h-32`}
            multiple
            required
            value={form.teams}
            onChange={(event) => setForm({ ...form, teams: multipleValues(event) })}
          >
            {teams.map((team) => (
              <option key={team._id} value={team._id}>
                {team.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {form.audience === 'roles' && (
        <Field label="Roles" hint="Hold Ctrl/Cmd to select multiple">
          <select
            className={`${inputClass} min-h-28`}
            multiple
            required
            value={form.roles}
            onChange={(event) => setForm({ ...form, roles: multipleValues(event) })}
          >
            <option value="ceo">CEO</option>
            <option value="supervisor">Supervisors</option>
            <option value="employee">Employees</option>
          </select>
        </Field>
      )}
      <Field label="Expires at" hint="Optional">
        <input
          className={inputClass}
          type="datetime-local"
          value={form.expiresAt}
          onChange={(event) => setForm({ ...form, expiresAt: event.target.value })}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={form.pinned}
          onChange={(event) => setForm({ ...form, pinned: event.target.checked })}
        />{' '}
        Pin this announcement
      </label>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        Publish announcement
      </button>
    </form>
  );
}

export function AnnouncementsPage() {
  const user = useSelector((state) => state.auth.user);
  const userId = user._id ?? user.id;
  const canCreate = user.role !== 'employee';
  const [announcements, setAnnouncements] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [communicationApi.announcements()];
      if (canCreate) requests.push(departmentsApi.list(), teamsApi.list());
      const [announcementData, departmentData, teamData] = await Promise.all(requests);
      setAnnouncements(announcementData.announcements);
      setDepartments(departmentData?.departments ?? []);
      setTeams(teamData?.teams ?? []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [canCreate]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function act(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function create(payload) {
    await act(() => communicationApi.createAnnouncement(payload));
    setOpen(false);
  }
  async function read(item) {
    if (!item.readBy.some((receipt) => (receipt.user._id ?? receipt.user) === userId))
      await act(() => communicationApi.readAnnouncement(item._id));
  }
  async function archive(item) {
    if (window.confirm('Archive this announcement?'))
      await act(() => communicationApi.archiveAnnouncement(item._id));
  }
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Company communication"
        title="Announcements"
        description="Company, department, team, and role notices with priority, expiry, and acknowledgement."
        action={
          canCreate ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              onClick={() => setOpen(true)}
            >
              <Plus className="size-4" /> New announcement
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : announcements.length ? (
        <div className="space-y-4">
          {announcements.map((item) => {
            const readByMe = item.readBy.some(
              (receipt) => (receipt.user._id ?? receipt.user) === userId,
            );
            const own = (item.author._id ?? item.author.id) === userId;
            return (
              <article
                key={item._id}
                className={`rounded-2xl border bg-white p-6 shadow-sm dark:bg-slate-900 ${item.priority === 'urgent' ? 'border-red-300 dark:border-red-900' : item.priority === 'important' ? 'border-gold/60' : 'border-slate-200 dark:border-slate-800'}`}
                onMouseEnter={() => read(item)}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-gold">
                      <Megaphone className="size-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-navy dark:text-white">
                          {item.title}
                        </h2>
                        <StatusBadge value={item.priority} />
                        {item.pinned && (
                          <span className="rounded-full bg-gold/15 px-2.5 py-1 text-xs font-bold text-gold-dark">
                            Pinned
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.author.firstName} {item.author.lastName} ·{' '}
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(item.publishedAt))}
                      </p>
                    </div>
                  </div>
                  {(user.role === 'ceo' || own) && (
                    <button
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-500"
                      disabled={busy}
                      onClick={() => archive(item)}
                    >
                      <Archive className="size-4" /> Archive
                    </button>
                  )}
                </div>
                <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">
                  {item.body}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="capitalize">Audience: {item.audience}</span>
                  <span>·</span>
                  <span>{readByMe ? 'Read' : 'Unread'}</span>
                  {!readByMe && (
                    <button
                      className="ml-auto rounded-lg bg-navy px-3 py-1.5 font-bold text-white"
                      disabled={busy}
                      onClick={() => read(item)}
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No announcements"
          description="Published notices for your company, department, team, or role will appear here."
        />
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Publish announcement"
        size="max-w-3xl"
      >
        <AnnouncementForm
          role={user.role}
          departments={departments}
          teams={teams}
          onSubmit={create}
          busy={busy}
        />
      </Modal>
    </div>
  );
}
