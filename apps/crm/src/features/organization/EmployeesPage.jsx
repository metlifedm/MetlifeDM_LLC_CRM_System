import { Archive, ChevronLeft, ChevronRight, Pencil, Plus, Search } from 'lucide-react';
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

const emptyCreateForm = {
  firstName: '',
  lastName: '',
  email: '',
  temporaryPassword: '',
  role: 'employee',
  department: '',
  jobTitle: '',
  phone: '',
  joiningDate: '',
  employmentStatus: 'active',
  employmentType: 'full_time',
  workLocation: '',
  skills: '',
};

function EmployeeForm({ departments, onSubmit, busy }) {
  const [form, setForm] = useState(emptyCreateForm);
  function update(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }
  function submit(event) {
    event.preventDefault();
    onSubmit({
      ...form,
      skills: form.skills
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean),
      teams: [],
      authorizedDepartments: form.role === 'supervisor' && form.department ? [form.department] : [],
      department: form.department || undefined,
      joiningDate: form.joiningDate || undefined,
      jobTitle: form.jobTitle || undefined,
      phone: form.phone || undefined,
      workLocation: form.workLocation || undefined,
    });
  }
  return (
    <form className="space-y-5" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name">
          <input
            className={inputClass}
            required
            value={form.firstName}
            onChange={(e) => update('firstName', e.target.value)}
          />
        </Field>
        <Field label="Last name">
          <input
            className={inputClass}
            required
            value={form.lastName}
            onChange={(e) => update('lastName', e.target.value)}
          />
        </Field>
        <Field label="Work email">
          <input
            className={inputClass}
            type="email"
            required
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
          />
        </Field>
        <Field
          label="Temporary password"
          hint="12+ characters with upper/lowercase, number and symbol"
        >
          <input
            className={inputClass}
            type="password"
            required
            minLength={12}
            value={form.temporaryPassword}
            onChange={(e) => update('temporaryPassword', e.target.value)}
          />
        </Field>
        <Field label="Account role">
          <select
            className={inputClass}
            value={form.role}
            onChange={(e) => update('role', e.target.value)}
          >
            <option value="employee">Employee</option>
            <option value="supervisor">Supervisor</option>
          </select>
        </Field>
        <Field label="Department">
          <select
            className={inputClass}
            value={form.department}
            onChange={(e) => update('department', e.target.value)}
          >
            <option value="">Unassigned</option>
            {departments.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Job title">
          <input
            className={inputClass}
            value={form.jobTitle}
            onChange={(e) => update('jobTitle', e.target.value)}
          />
        </Field>
        <Field label="Joining date">
          <input
            className={inputClass}
            type="date"
            value={form.joiningDate}
            onChange={(e) => update('joiningDate', e.target.value)}
          />
        </Field>
        <Field label="Employment type">
          <select
            className={inputClass}
            value={form.employmentType}
            onChange={(e) => update('employmentType', e.target.value)}
          >
            <option value="full_time">Full time</option>
            <option value="part_time">Part time</option>
            <option value="contract">Contract</option>
            <option value="intern">Intern</option>
          </select>
        </Field>
        <Field label="Employment status">
          <select
            className={inputClass}
            value={form.employmentStatus}
            onChange={(e) => update('employmentStatus', e.target.value)}
          >
            <option value="active">Active</option>
            <option value="probation">Probation</option>
            <option value="on_leave">On leave</option>
            <option value="notice">Notice</option>
          </select>
        </Field>
        <Field label="Phone">
          <input
            className={inputClass}
            value={form.phone}
            onChange={(e) => update('phone', e.target.value)}
          />
        </Field>
        <Field label="Work location">
          <input
            className={inputClass}
            value={form.workLocation}
            onChange={(e) => update('workLocation', e.target.value)}
          />
        </Field>
      </div>
      <Field label="Skills" hint="Comma-separated">
        <input
          className={inputClass}
          value={form.skills}
          onChange={(e) => update('skills', e.target.value)}
          placeholder="SEO, React, Client communication"
        />
      </Field>
      <button
        className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-60"
        disabled={busy}
        type="submit"
      >
        {busy ? 'Creating employee…' : 'Create employee account'}
      </button>
    </form>
  );
}

function EmployeeDetails({ employee, history, canManage, canArchive, onSave, onArchive, busy }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    phone: employee.phone || '',
    jobTitle: employee.jobTitle || '',
    workLocation: employee.workLocation || '',
    employmentStatus: employee.employmentStatus || 'active',
    skills: (employee.skills || []).join(', '),
  });
  function submit(event) {
    event.preventDefault();
    onSave({
      ...form,
      skills: form.skills
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      phone: form.phone || undefined,
      jobTitle: form.jobTitle || undefined,
      workLocation: form.workLocation || undefined,
    }).then((saved) => {
      if (saved) setEditing(false);
    });
  }
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <span className="grid size-16 place-items-center rounded-2xl bg-navy text-lg font-black text-gold">
          {employee.firstName?.[0]}
          {employee.lastName?.[0]}
        </span>
        <div>
          <h3 className="text-xl font-black text-navy dark:text-white">{employee.fullName}</h3>
          <p className="text-sm text-slate-500">
            {employee.employeeId || 'No employee ID'} · {employee.role}
          </p>
        </div>
      </div>
      {editing ? (
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone">
              <input
                className={inputClass}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Job title">
              <input
                className={inputClass}
                disabled={!canManage}
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
              />
            </Field>
            <Field label="Work location">
              <input
                className={inputClass}
                disabled={!canManage}
                value={form.workLocation}
                onChange={(e) => setForm({ ...form, workLocation: e.target.value })}
              />
            </Field>
            <Field label="Employment status">
              <select
                className={inputClass}
                disabled={!canManage}
                value={form.employmentStatus}
                onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="probation">Probation</option>
                <option value="on_leave">On leave</option>
                <option value="notice">Notice</option>
                <option value="terminated">Terminated</option>
              </select>
            </Field>
          </div>
          <Field label="Skills">
            <input
              className={inputClass}
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
            />
          </Field>
          <div className="flex gap-3">
            <button
              className="rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              disabled={busy}
            >
              Save changes
            </button>
            <button
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold"
              type="button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Detail label="Email" value={employee.email} />
            <Detail label="Phone" value={employee.phone} />
            <Detail label="Job title" value={employee.jobTitle} />
            <Detail label="Department" value={employee.department?.name} />
            <Detail label="Designation" value={employee.designation?.name} />
            <Detail
              label="Manager"
              value={
                employee.manager
                  ? `${employee.manager.firstName} ${employee.manager.lastName}`
                  : undefined
              }
            />
            <Detail label="Employment" value={employee.employmentStatus} />
            <Detail label="Location" value={employee.workLocation} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              type="button"
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-4" />
              Edit profile
            </button>
            {canArchive && (
              <button
                className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700"
                type="button"
                onClick={onArchive}
              >
                <Archive className="size-4" />
                Archive
              </button>
            )}
          </div>
        </>
      )}
      <div>
        <h4 className="text-sm font-bold text-slate-800 dark:text-white">Profile history</h4>
        <div className="mt-3 space-y-2">
          {history.length ? (
            history.slice(0, 10).map((event) => (
              <div
                key={event._id}
                className="rounded-xl border border-slate-100 px-3 py-2.5 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold capitalize text-slate-700 dark:text-slate-200">
                    {event.action.replaceAll('.', ' ')}
                  </p>
                  <time className="text-xs text-slate-400">
                    {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
                      new Date(event.createdAt),
                    )}
                  </time>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Changed by{' '}
                  {event.changedBy
                    ? `${event.changedBy.firstName} ${event.changedBy.lastName}`
                    : 'System'}{' '}
                  · {Object.keys(event.changes || {}).join(', ') || 'Account record'}
                </p>
              </div>
            ))
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500 dark:bg-slate-800/50">
              No recorded profile changes yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-bold capitalize text-slate-800 dark:text-white">
        {typeof value === 'string' ? value.replaceAll('_', ' ') : value || 'Not assigned'}
      </p>
    </div>
  );
}

export function EmployeesPage() {
  const user = useSelector((state) => state.auth.user);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({
    page: 1,
    search: '',
    department: '',
    employmentStatus: '',
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [employeeData, departmentData] = await Promise.all([
        employeesApi.list(filters),
        departmentsApi.list(),
      ]);
      setEmployees(employeeData.employees);
      setPagination(employeeData.pagination);
      setDepartments(departmentData.departments);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function createEmployee(payload) {
    setBusy(true);
    setError('');
    try {
      await employeesApi.create(payload);
      setCreateOpen(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function openEmployee(id) {
    setBusy(true);
    try {
      const [data, historyData] = await Promise.all([
        employeesApi.get(id),
        employeesApi.history(id),
      ]);
      setSelected(data.employee);
      setHistory(historyData.history);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function updateEmployee(payload) {
    setBusy(true);
    try {
      const data = await employeesApi.update(selected.id, payload);
      setSelected(data.employee);
      const historyData = await employeesApi.history(selected.id);
      setHistory(historyData.history);
      await load();
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function archiveSelected() {
    if (!window.confirm('Archive this employee and revoke all of their sessions?')) return;
    setBusy(true);
    try {
      await employeesApi.archive(selected.id);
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
        title="Employees"
        description="Search and manage company accounts, roles, employment details, and reporting profiles."
        action={
          user.role === 'ceo' ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              type="button"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" />
              Add employee
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            className={`${inputClass} mt-0 pl-9`}
            placeholder="Search name, email, ID or title"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, page: 1, search: e.target.value })}
          />
        </div>
        <select
          className={`${inputClass} mt-0 sm:w-52`}
          value={filters.department}
          onChange={(e) => setFilters({ ...filters, page: 1, department: e.target.value })}
        >
          <option value="">All departments</option>
          {departments.map((department) => (
            <option key={department._id} value={department._id}>
              {department.name}
            </option>
          ))}
        </select>
        <select
          className={`${inputClass} mt-0 sm:w-44`}
          value={filters.employmentStatus}
          onChange={(e) => setFilters({ ...filters, page: 1, employmentStatus: e.target.value })}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="probation">Probation</option>
          <option value="on_leave">On leave</option>
          <option value="notice">Notice</option>
        </select>
      </section>
      {loading ? (
        <LoadingState />
      ) : employees.length ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Role</th>
                  <th className="px-5 py-4">Department</th>
                  <th className="px-5 py-4">Job title</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {employees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    onClick={() => openEmployee(employee.id)}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-navy text-xs font-black text-gold">
                          {employee.firstName?.[0]}
                          {employee.lastName?.[0]}
                        </span>
                        <div>
                          <p className="font-bold text-slate-800 dark:text-white">
                            {employee.fullName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {employee.employeeId || employee.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm capitalize text-slate-600 dark:text-slate-300">
                      {employee.role}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {employee.department?.name || 'Unassigned'}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {employee.jobTitle || 'Not assigned'}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge value={employee.employmentStatus || employee.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm dark:border-slate-800">
            <span className="text-slate-500">{pagination.total} employees</span>
            <div className="flex items-center gap-2">
              <button
                className="grid size-9 place-items-center rounded-lg border border-slate-200 disabled:opacity-40 dark:border-slate-700"
                disabled={pagination.page <= 1}
                onClick={() => setFilters({ ...filters, page: pagination.page - 1 })}
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="text-xs font-semibold">
                {pagination.page} / {pagination.pages}
              </span>
              <button
                className="grid size-9 place-items-center rounded-lg border border-slate-200 disabled:opacity-40 dark:border-slate-700"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters({ ...filters, page: pagination.page + 1 })}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </footer>
        </section>
      ) : (
        <EmptyState
          title="No employees found"
          description="Adjust the filters or create the first employee account."
        />
      )}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add employee"
        description="Creates a secure account that requires a password change at first login."
      >
        <EmployeeForm departments={departments} onSubmit={createEmployee} busy={busy} />
      </Modal>
      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setHistory([]);
        }}
        title="Employee profile"
        size="max-w-3xl"
      >
        {selected && (
          <EmployeeDetails
            employee={selected}
            history={history}
            canManage={user.role !== 'employee'}
            canArchive={user.role === 'ceo' && selected.id !== user.id}
            onSave={updateEmployee}
            onArchive={archiveSelected}
            busy={busy}
          />
        )}
      </Modal>
    </div>
  );
}
