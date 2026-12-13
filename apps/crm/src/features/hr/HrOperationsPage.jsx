import { Briefcase, CalendarClock, Scale } from 'lucide-react';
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
import { attendanceApi, leaveApi } from './hr.service.js';

const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function ScheduleForm({ departments, onSubmit, busy }) {
  const [form, setForm] = useState({
    name: 'Standard work week',
    department: '',
    timezone: 'America/New_York',
    workingDays: [1, 2, 3, 4, 5],
    startTime: '09:00',
    endTime: '18:00',
    breakMinutes: 60,
    graceMinutes: 15,
    fullDayMinutes: 480,
    halfDayMinutes: 240,
  });
  function toggleDay(day) {
    setForm({
      ...form,
      workingDays: form.workingDays.includes(day)
        ? form.workingDays.filter((value) => value !== day)
        : [...form.workingDays, day].sort(),
    });
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ ...form, department: form.department || undefined });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Schedule name">
          <input
            className={inputClass}
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </Field>
        <Field label="Department" hint="Leave empty to make this option company-wide">
          <select
            className={inputClass}
            value={form.department}
            onChange={(event) => setForm({ ...form, department: event.target.value })}
          >
            <option value="">Company-wide</option>
            {departments.map((department) => (
              <option key={department._id} value={department._id}>
                {department.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Timezone">
          <input
            className={inputClass}
            required
            value={form.timezone}
            onChange={(event) => setForm({ ...form, timezone: event.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <input
              className={inputClass}
              type="time"
              value={form.startTime}
              onChange={(event) => setForm({ ...form, startTime: event.target.value })}
            />
          </Field>
          <Field label="Ends">
            <input
              className={inputClass}
              type="time"
              value={form.endTime}
              onChange={(event) => setForm({ ...form, endTime: event.target.value })}
            />
          </Field>
        </div>
        <Field
          label="Interval allowance (minutes)"
          hint="Employees may split this allowance across multiple measured intervals."
        >
          <input
            className={inputClass}
            type="number"
            min="0"
            max="240"
            value={form.breakMinutes}
            onChange={(event) => setForm({ ...form, breakMinutes: Number(event.target.value) })}
          />
        </Field>
        <Field label="Grace minutes">
          <input
            className={inputClass}
            type="number"
            min="0"
            max="180"
            value={form.graceMinutes}
            onChange={(event) => setForm({ ...form, graceMinutes: Number(event.target.value) })}
          />
        </Field>
        <Field label="Full-day minutes">
          <input
            className={inputClass}
            type="number"
            min="60"
            value={form.fullDayMinutes}
            onChange={(event) => setForm({ ...form, fullDayMinutes: Number(event.target.value) })}
          />
        </Field>
        <Field label="Half-day minutes">
          <input
            className={inputClass}
            type="number"
            min="30"
            value={form.halfDayMinutes}
            onChange={(event) => setForm({ ...form, halfDayMinutes: Number(event.target.value) })}
          />
        </Field>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Working days</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {weekdayNames.map((name, day) => (
            <button
              key={name}
              type="button"
              onClick={() => toggleDay(day)}
              className={`rounded-lg px-3 py-2 text-xs font-bold ${form.workingDays.includes(day) ? 'bg-navy text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800'}`}
            >
              {name}
            </button>
          ))}
        </div>
      </fieldset>
      <button
        className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white"
        disabled={busy || !form.workingDays.length}
      >
        Create schedule
      </button>
    </form>
  );
}

function CategoryForm({ onSubmit, busy }) {
  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    annualAllowance: 12,
    carryForwardLimit: 0,
    minimumNoticeDays: 0,
    maximumConsecutiveDays: 30,
    paid: true,
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(form);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category name">
          <input
            className={inputClass}
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </Field>
        <Field label="Code">
          <input
            className={inputClass}
            required
            value={form.code}
            onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Annual allowance">
          <input
            className={inputClass}
            type="number"
            min="0"
            max="366"
            value={form.annualAllowance}
            onChange={(event) => setForm({ ...form, annualAllowance: Number(event.target.value) })}
          />
        </Field>
        <Field label="Carry-forward limit">
          <input
            className={inputClass}
            type="number"
            min="0"
            max="366"
            value={form.carryForwardLimit}
            onChange={(event) =>
              setForm({ ...form, carryForwardLimit: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Minimum notice days">
          <input
            className={inputClass}
            type="number"
            min="0"
            value={form.minimumNoticeDays}
            onChange={(event) =>
              setForm({ ...form, minimumNoticeDays: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Maximum consecutive days">
          <input
            className={inputClass}
            type="number"
            min="1"
            value={form.maximumConsecutiveDays}
            onChange={(event) =>
              setForm({ ...form, maximumConsecutiveDays: Number(event.target.value) })
            }
          />
        </Field>
      </div>
      <Field label="Description">
        <textarea
          className={inputClass}
          rows="3"
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={form.paid}
          onChange={(event) => setForm({ ...form, paid: event.target.checked })}
        />{' '}
        Paid leave
      </label>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        Create leave category
      </button>
    </form>
  );
}

function BalanceForm({ employees, categories, onSubmit, busy }) {
  const [form, setForm] = useState({
    employee: '',
    category: '',
    year: new Date().getFullYear(),
    adjustment: 0,
    reason: '',
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(form);
      }}
    >
      <Field label="Employee">
        <select
          className={inputClass}
          required
          value={form.employee}
          onChange={(event) => setForm({ ...form, employee: event.target.value })}
        >
          <option value="">Select employee</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.fullName}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Leave category">
        <select
          className={inputClass}
          required
          value={form.category}
          onChange={(event) => setForm({ ...form, category: event.target.value })}
        >
          <option value="">Select category</option>
          {categories.map((category) => (
            <option key={category._id} value={category._id}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Year">
          <input
            className={inputClass}
            type="number"
            min="2000"
            max="2200"
            value={form.year}
            onChange={(event) => setForm({ ...form, year: Number(event.target.value) })}
          />
        </Field>
        <Field label="Adjustment days" hint="This sets the manual adjustment">
          <input
            className={inputClass}
            type="number"
            min="-366"
            max="366"
            value={form.adjustment}
            onChange={(event) => setForm({ ...form, adjustment: Number(event.target.value) })}
          />
        </Field>
      </div>
      <Field label="Audit reason">
        <textarea
          className={inputClass}
          required
          rows="3"
          value={form.reason}
          onChange={(event) => setForm({ ...form, reason: event.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        Save balance adjustment
      </button>
    </form>
  );
}

export function HrOperationsPage() {
  const user = useSelector((state) => state.auth.user);
  const isCeo = user.role === 'ceo';
  const [schedules, setSchedules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [modal, setModal] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [attendanceApi.schedules(), leaveApi.categories()];
      if (isCeo) requests.push(departmentsApi.list(), employeesApi.list({ limit: 100 }));
      const [scheduleData, categoryData, departmentData, employeeData] =
        await Promise.all(requests);
      setSchedules(scheduleData.schedules);
      setCategories(categoryData.categories);
      setDepartments(departmentData?.departments ?? []);
      setEmployees(employeeData?.employees ?? []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [isCeo]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function act(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      setModal('');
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
        eyebrow="People administration"
        title="HR operations"
        description="Configure work schedules, attendance policies, leave categories, and audited balance adjustments."
        action={
          isCeo ? (
            <div className="flex flex-wrap gap-2">
              <button
                className="rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
                onClick={() => setModal('schedule')}
              >
                New schedule
              </button>
              <button
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold dark:border-slate-700"
                onClick={() => setModal('category')}
              >
                New leave type
              </button>
            </div>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-black text-navy dark:text-white">
              <CalendarClock className="size-5 text-gold-dark" /> Work schedules
            </h2>
            <div className="space-y-3">
              {schedules.length ? (
                schedules.map((schedule) => (
                  <article
                    key={schedule._id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-black">{schedule.name}</p>
                        <p className="text-sm text-slate-500">
                          {schedule.department?.name ?? 'Company-wide'} · {schedule.timezone}
                        </p>
                      </div>
                      <StatusBadge value={schedule.active ? 'active' : 'inactive'} />
                    </div>
                    <p className="mt-3 text-sm">
                      {schedule.startTime}–{schedule.endTime} ·{' '}
                      {schedule.workingDays.map((day) => weekdayNames[day]).join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {schedule.graceMinutes}m grace · {schedule.fullDayMinutes}m full day ·{' '}
                      {schedule.breakMinutes}m interval allowance
                    </p>
                    {isCeo && (
                      <button
                        className="mt-3 text-xs font-bold text-gold-dark"
                        onClick={() =>
                          act(() =>
                            attendanceApi.updateSchedule(schedule._id, {
                              active: !schedule.active,
                            }),
                          )
                        }
                      >
                        {schedule.active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </article>
                ))
              ) : (
                <EmptyState
                  title="No work schedule"
                  description="Create at least one active schedule before employees check in."
                />
              )}
            </div>
          </section>
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-black text-navy dark:text-white">
              <Briefcase className="size-5 text-gold-dark" /> Leave categories
            </h2>
            <div className="space-y-3">
              {categories.length ? (
                categories.map((category) => (
                  <article
                    key={category._id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-black">
                          {category.name}{' '}
                          <span className="text-xs text-gold-dark">{category.code}</span>
                        </p>
                        <p className="text-sm text-slate-500">
                          {category.annualAllowance} days/year · {category.paid ? 'Paid' : 'Unpaid'}
                        </p>
                      </div>
                      <StatusBadge value={category.active ? 'active' : 'inactive'} />
                    </div>
                    <p className="mt-3 text-sm text-slate-500">
                      {category.description ||
                        `Up to ${category.maximumConsecutiveDays} consecutive days`}
                    </p>
                    {isCeo && (
                      <button
                        className="mt-3 text-xs font-bold text-gold-dark"
                        onClick={() =>
                          act(() =>
                            leaveApi.updateCategory(category._id, { active: !category.active }),
                          )
                        }
                      >
                        {category.active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </article>
                ))
              ) : (
                <EmptyState
                  title="No leave categories"
                  description="Configure at least one category before leave can be requested."
                />
              )}
            </div>
          </section>
        </div>
      )}
      {isCeo && (
        <button
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold dark:border-slate-700"
          onClick={() => setModal('balance')}
        >
          <Scale className="size-4" /> Adjust leave balance
        </button>
      )}
      <Modal open={modal === 'schedule'} onClose={() => setModal('')} title="Create work schedule">
        <ScheduleForm
          departments={departments}
          busy={busy}
          onSubmit={(payload) => act(() => attendanceApi.createSchedule(payload))}
        />
      </Modal>
      <Modal open={modal === 'category'} onClose={() => setModal('')} title="Create leave category">
        <CategoryForm
          busy={busy}
          onSubmit={(payload) => act(() => leaveApi.createCategory(payload))}
        />
      </Modal>
      <Modal
        open={modal === 'balance'}
        onClose={() => setModal('')}
        title="Adjust leave balance"
        description="All adjustments are recorded in the security audit log."
      >
        <BalanceForm
          employees={employees}
          categories={categories}
          busy={busy}
          onSubmit={(payload) => act(() => leaveApi.adjustBalance(payload))}
        />
      </Modal>
    </div>
  );
}
