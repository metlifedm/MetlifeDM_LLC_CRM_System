import {
  AlertTriangle,
  CalendarCheck2,
  Clock3,
  Coffee,
  LogIn,
  LogOut,
  Pencil,
  Play,
  Settings2,
  Square,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/OrganizationUI.jsx';
import { attendanceApi } from './hr.service.js';

function formatDateTime(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(value),
      )
    : '—';
}
function formatTime(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(value))
    : '…';
}
function duration(minutes = 0) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
function clockDuration(seconds = 0) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainder = safeSeconds % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(remainder).padStart(2, '0')}s`;
}
function activeInterval(attendance) {
  return attendance?.intervals?.find((interval) => interval.startedAt && !interval.endedAt);
}
function liveShift(attendance, schedule, now) {
  if (!attendance?.checkInAt)
    return { workedSeconds: 0, intervalSeconds: 0, allowanceSeconds: 0, onInterval: false };
  const allowanceSeconds = Math.max(0, (schedule?.breakMinutes ?? 0) * 60);
  const recordedSeconds = attendance.intervalSeconds ?? 0;
  const runningInterval = activeInterval(attendance);
  const runningSeconds = runningInterval
    ? Math.min(
        Math.max(0, Math.floor((now - new Date(runningInterval.startedAt).getTime()) / 1000)),
        Math.max(0, allowanceSeconds - recordedSeconds),
      )
    : 0;
  const intervalSeconds = recordedSeconds + runningSeconds;
  const end = attendance.checkOutAt ? new Date(attendance.checkOutAt).getTime() : now;
  const grossSeconds = Math.max(
    0,
    Math.floor((end - new Date(attendance.checkInAt).getTime()) / 1000),
  );
  return {
    workedSeconds: Math.max(0, grossSeconds - intervalSeconds),
    intervalSeconds,
    allowanceSeconds,
    onInterval: Boolean(runningInterval),
  };
}
function localInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function AdjustmentForm({ record, onSubmit, busy }) {
  const [form, setForm] = useState({
    checkInAt: localInput(record.checkInAt),
    checkOutAt: localInput(record.checkOutAt),
    status: record.status,
    adjustmentReason: '',
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          checkInAt: form.checkInAt ? new Date(form.checkInAt).toISOString() : undefined,
          checkOutAt: form.checkOutAt ? new Date(form.checkOutAt).toISOString() : undefined,
          status: form.status,
          adjustmentReason: form.adjustmentReason,
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Check-in">
          <input
            className={inputClass}
            type="datetime-local"
            value={form.checkInAt}
            onChange={(event) => setForm({ ...form, checkInAt: event.target.value })}
          />
        </Field>
        <Field label="Check-out">
          <input
            className={inputClass}
            type="datetime-local"
            value={form.checkOutAt}
            onChange={(event) => setForm({ ...form, checkOutAt: event.target.value })}
          />
        </Field>
      </div>
      <Field label="Attendance status">
        <select
          className={inputClass}
          value={form.status}
          onChange={(event) => setForm({ ...form, status: event.target.value })}
        >
          {['present', 'late', 'half_day', 'absent', 'leave', 'holiday'].map((status) => (
            <option key={status} value={status}>
              {status.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Reason for correction">
        <textarea
          className={inputClass}
          required
          rows="3"
          value={form.adjustmentReason}
          onChange={(event) => setForm({ ...form, adjustmentReason: event.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        Save audited correction
      </button>
    </form>
  );
}

const weekdayOptions = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun'],
];

function QuickScheduleForm({ onSubmit, busy }) {
  const currentWeekday = new Date().getDay();
  const [form, setForm] = useState(() => ({
    name: 'Standard work schedule',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    workingDays: [1, 2, 3, 4, 5],
    startTime: '09:00',
    endTime: '18:00',
    breakMinutes: 60,
    graceMinutes: 15,
    fullDayMinutes: 480,
    halfDayMinutes: 240,
    active: true,
  }));

  function toggleDay(day) {
    setForm((current) => ({
      ...current,
      workingDays: current.workingDays.includes(day)
        ? current.workingDays.filter((value) => value !== day)
        : [...current.workingDays, day].sort(),
    }));
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(form);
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
        <Field label="IANA timezone">
          <input
            className={inputClass}
            required
            value={form.timezone}
            onChange={(event) => setForm({ ...form, timezone: event.target.value })}
            placeholder="America/New_York"
          />
        </Field>
        <Field label="Start time">
          <input
            className={inputClass}
            required
            type="time"
            value={form.startTime}
            onChange={(event) => setForm({ ...form, startTime: event.target.value })}
          />
        </Field>
        <Field label="End time">
          <input
            className={inputClass}
            required
            type="time"
            value={form.endTime}
            onChange={(event) => setForm({ ...form, endTime: event.target.value })}
          />
        </Field>
        <Field label="Interval allowance (minutes)">
          <input
            className={inputClass}
            min="0"
            max="240"
            required
            type="number"
            value={form.breakMinutes}
            onChange={(event) => setForm({ ...form, breakMinutes: Number(event.target.value) })}
          />
        </Field>
        <Field label="Late grace period (minutes)">
          <input
            className={inputClass}
            min="0"
            max="180"
            required
            type="number"
            value={form.graceMinutes}
            onChange={(event) => setForm({ ...form, graceMinutes: Number(event.target.value) })}
          />
        </Field>
        <Field label="Full day (minutes)">
          <input
            className={inputClass}
            min="60"
            max="1440"
            required
            type="number"
            value={form.fullDayMinutes}
            onChange={(event) => setForm({ ...form, fullDayMinutes: Number(event.target.value) })}
          />
        </Field>
        <Field label="Half day (minutes)">
          <input
            className={inputClass}
            min="30"
            max="720"
            required
            type="number"
            value={form.halfDayMinutes}
            onChange={(event) => setForm({ ...form, halfDayMinutes: Number(event.target.value) })}
          />
        </Field>
      </div>
      <fieldset>
        <legend className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Working days
        </legend>
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {weekdayOptions.map(([day, label]) => (
            <label
              className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center text-xs font-bold transition ${
                form.workingDays.includes(day)
                  ? 'border-navy bg-navy text-white dark:border-gold dark:bg-gold dark:text-navy'
                  : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-300'
              }`}
              key={day}
            >
              <input
                className="sr-only"
                type="checkbox"
                checked={form.workingDays.includes(day)}
                onChange={() => toggleDay(day)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        This creates a company-wide schedule option. Add as many shift options as the company needs;
        department-specific schedules can also be added from HR operations.
      </p>
      {!form.workingDays.includes(currentWeekday) && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-5 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Today is not selected as a working day. Check-in will remain unavailable today unless you
          select {weekdayOptions.find(([day]) => day === currentWeekday)?.[1]}.
        </p>
      )}
      <button
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-60"
        disabled={busy || !form.workingDays.length}
      >
        <CalendarCheck2 className="size-4" /> Create and activate schedule
      </button>
    </form>
  );
}

export function AttendancePage() {
  const user = useSelector((state) => state.auth.user);
  const manager = user.role !== 'employee';
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [today, setToday] = useState(null);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [scheduleSetupOpen, setScheduleSetupOpen] = useState(false);
  const [clockNow, setClockNow] = useState(0);
  const autoEndingInterval = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [year, monthNumber] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const [listResult, summaryResult, todayResult] = await Promise.allSettled([
      attendanceApi.list({ from: `${month}-01`, to: `${month}-${lastDay}`, limit: 100 }),
      attendanceApi.summary({ month }),
      attendanceApi.today(selectedScheduleId),
    ]);
    if (listResult.status === 'fulfilled') setRecords(listResult.value.records);
    else setError(listResult.reason.message);
    if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value.summary);
    if (todayResult.status === 'fulfilled') {
      setToday(todayResult.value);
    } else {
      setToday(null);
      setError((current) => current || todayResult.reason.message);
    }
    setLoading(false);
  }, [month, selectedScheduleId]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const openShift = today?.attendance?.checkInAt && !today.attendance.checkOutAt;
  useEffect(() => {
    if (!openShift) return undefined;
    const initialTick = window.setTimeout(() => setClockNow(Date.now()), 0);
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(timer);
    };
  }, [openShift]);

  async function attendanceAction(action) {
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
  async function saveAdjustment(payload) {
    await attendanceAction(() => attendanceApi.adjust(editing._id, payload));
    setEditing(null);
  }
  async function createDefaultSchedule(payload) {
    setBusy(true);
    setError('');
    try {
      await attendanceApi.createSchedule(payload);
      setScheduleSetupOpen(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const live = liveShift(today?.attendance, today?.schedule, clockNow);
  useEffect(() => {
    if (
      !live.onInterval ||
      live.allowanceSeconds === 0 ||
      live.intervalSeconds < live.allowanceSeconds ||
      autoEndingInterval.current
    )
      return;
    autoEndingInterval.current = true;
    attendanceApi
      .endInterval()
      .then(load)
      .catch((requestError) => setError(requestError.message))
      .finally(() => {
        autoEndingInterval.current = false;
      });
  }, [live.allowanceSeconds, live.intervalSeconds, live.onInterval, load]);

  const stats = [
    ['Present', summary.present ?? 0],
    ['Late', summary.late ?? 0],
    ['Half days', summary.halfDays ?? 0],
    ['Hours worked', Math.round(((summary.workedMinutes ?? 0) / 60) * 10) / 10],
    ['Overtime hours', Math.round(((summary.overtimeMinutes ?? 0) / 60) * 10) / 10],
  ];
  let shiftAction;
  let intervalAction = null;
  if (today?.configurationRequired) {
    shiftAction =
      user.role === 'ceo' ? (
        <button
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
          onClick={() => setScheduleSetupOpen(true)}
        >
          <Settings2 className="size-4" /> Configure schedule
        </button>
      ) : (
        <button
          className="inline-flex items-center gap-2 rounded-xl bg-slate-200 px-4 py-2.5 text-sm font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          disabled
        >
          <LogIn className="size-4" /> Schedule required
        </button>
      );
  } else if (today?.attendance?.checkInAt) {
    shiftAction = (
      <button
        className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
        disabled={busy || today.attendance.checkOutAt}
        onClick={() => attendanceAction(() => attendanceApi.checkOut())}
      >
        <LogOut className="size-4" />
        {today.attendance.checkOutAt ? 'Shift completed' : 'Check out'}
      </button>
    );
    if (!today.attendance.checkOutAt && live.allowanceSeconds > 0) {
      const allowanceUsed = live.intervalSeconds >= live.allowanceSeconds;
      intervalAction = live.onInterval ? (
        <button
          className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
          disabled={busy}
          onClick={() => attendanceAction(() => attendanceApi.endInterval())}
        >
          <Square className="size-4" /> End interval
        </button>
      ) : (
        <button
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-navy disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          disabled={busy || allowanceUsed}
          onClick={() => attendanceAction(() => attendanceApi.startInterval())}
        >
          <Play className="size-4" /> {allowanceUsed ? 'Interval used' : 'Start interval'}
        </button>
      );
    }
  } else if (today?.selectionRequired) {
    shiftAction = (
      <button
        className="inline-flex items-center gap-2 rounded-xl bg-slate-200 px-4 py-2.5 text-sm font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        disabled
      >
        <CalendarCheck2 className="size-4" /> Select schedule
      </button>
    );
  } else if (today && !today.isWorkingDay) {
    shiftAction = (
      <button
        className="inline-flex items-center gap-2 rounded-xl bg-slate-200 px-4 py-2.5 text-sm font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        disabled
      >
        <CalendarCheck2 className="size-4" /> Non-working day
      </button>
    );
  } else {
    shiftAction = (
      <button
        className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
        disabled={busy || !today?.schedule}
        onClick={() =>
          attendanceAction(() => attendanceApi.checkIn(today.schedule._id ?? today.schedule.id))
        }
      >
        <LogIn className="size-4" /> Check in
      </button>
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workforce operations"
        title="Attendance"
        description="Server-timed check-ins, working hours, monthly summaries, and scoped team reports."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {user.role === 'ceo' && !today?.configurationRequired && (
              <button
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-navy dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                onClick={() => setScheduleSetupOpen(true)}
              >
                <Settings2 className="size-4" /> Add schedule
              </button>
            )}
            {intervalAction}
            {shiftAction}
          </div>
        }
      />
      <ErrorBanner message={error} />
      {today?.configurationRequired && (
        <section className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/70 dark:bg-amber-950/20">
          <div className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
              <AlertTriangle className="size-5" />
            </span>
            <div>
              <h2 className="font-black text-amber-950 dark:text-amber-100">
                Work schedule required
              </h2>
              <p className="mt-1 text-sm leading-6 text-amber-800 dark:text-amber-200/80">
                Check-in is paused until an active company or department schedule defines working
                days, hours, interval allowance, and timezone.
              </p>
            </div>
          </div>
          {user.role === 'ceo' && (
            <button
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-amber-300 dark:text-amber-950"
              onClick={() => setScheduleSetupOpen(true)}
            >
              <Settings2 className="size-4" /> Set up now
            </button>
          )}
        </section>
      )}
      {!today?.attendance && today?.schedules?.length > 1 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(18rem,28rem)] md:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold-dark">
                Shift selection
              </p>
              <h2 className="mt-1 font-black text-navy dark:text-white">
                Choose your schedule before check-in
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Only active company-wide and department schedules assigned to you are available.
              </p>
            </div>
            <select
              className={inputClass}
              value={selectedScheduleId}
              onChange={(event) => setSelectedScheduleId(event.target.value)}
            >
              <option value="">Select a work schedule</option>
              {today.schedules.map((schedule) => (
                <option key={schedule._id} value={schedule._id}>
                  {schedule.name} · {schedule.startTime}–{schedule.endTime} · {schedule.timezone}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm font-semibold text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-black text-navy dark:text-white">{value}</p>
          </div>
        ))}
      </div>
      {today?.schedule && (
        <section className="grid gap-4 rounded-2xl border border-gold/30 bg-gold/5 p-5 md:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase text-gold-dark">Today</p>
            <p className="mt-1 font-black text-navy dark:text-white">{today.workDate}</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              {today.isWorkingDay ? 'Scheduled working day' : 'Scheduled non-working day'}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-gold-dark">Schedule</p>
            <p className="mt-1 font-semibold">{today.schedule.name}</p>
            <p className="text-sm text-slate-500">
              {today.schedule.startTime}–{today.schedule.endTime} · {today.schedule.timezone}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-gold-dark">Recorded</p>
            <p className="mt-1 text-sm">In: {formatDateTime(today.attendance?.checkInAt)}</p>
            <p className="text-sm">Out: {formatDateTime(today.attendance?.checkOutAt)}</p>
          </div>
        </section>
      )}
      {today?.attendance?.checkInAt && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Live working time
              </p>
              <p className="mt-2 text-2xl font-black text-navy dark:text-white">
                {clockDuration(live.workedSeconds)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Interval time is deducted as it occurs.</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Interval used
              </p>
              <p className="mt-2 text-2xl font-black text-navy dark:text-white">
                {clockDuration(live.intervalSeconds)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Allowance: {clockDuration(live.allowanceSeconds)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Sessions: {today.attendance.intervals?.length ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</p>
              <p
                className={`mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-black ${
                  live.onInterval
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                    : today.attendance.checkOutAt
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                }`}
              >
                {live.onInterval ? <Coffee className="size-4" /> : <Clock3 className="size-4" />}
                {live.onInterval
                  ? 'Interval running'
                  : today.attendance.checkOutAt
                    ? 'Shift completed'
                    : 'Working'}
              </p>
              {live.allowanceSeconds > 0 && (
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-[width]"
                    style={{
                      width: `${Math.min(100, (live.intervalSeconds / live.allowanceSeconds) * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      )}
      <div className="flex items-center gap-3">
        <CalendarCheck2 className="size-5 text-gold-dark" />
        <input
          className={`${inputClass} mt-0 max-w-48`}
          type="month"
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : records.length ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-5 py-4">Date</th>
                <th className="px-5 py-4">Schedule</th>
                <th className="px-5 py-4">Check-in / out</th>
                <th className="px-5 py-4">Intervals</th>
                <th className="px-5 py-4">Worked</th>
                <th className="px-5 py-4">Status</th>
                {manager && <th className="px-5 py-4">Action</th>}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr
                  key={record._id}
                  className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                >
                  <td className="px-5 py-4 font-semibold">
                    {record.employee.firstName} {record.employee.lastName}
                  </td>
                  <td className="px-5 py-4">{record.workDate}</td>
                  <td className="px-5 py-4">
                    <p className="font-semibold">{record.schedule?.name || 'Archived schedule'}</p>
                    {record.schedule && (
                      <p className="text-xs text-slate-500">
                        {record.schedule.startTime}–{record.schedule.endTime}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {formatDateTime(record.checkInAt)}
                    <br />
                    {formatDateTime(record.checkOutAt)}
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    {record.intervals?.length ? (
                      <div className="space-y-1">
                        {record.intervals.map((interval, index) => (
                          <p key={interval._id ?? `${record._id}-${index}`}>
                            {formatTime(interval.startedAt)}–{formatTime(interval.endedAt)} ·{' '}
                            {interval.endedAt ? clockDuration(interval.durationSeconds) : 'Running'}
                          </p>
                        ))}
                      </div>
                    ) : (
                      'No intervals'
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="size-4" />
                      {duration(record.workedMinutes)}
                    </span>
                    {record.overtimeMinutes > 0 && (
                      <span className="mt-1 block text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        +{duration(record.overtimeMinutes)} overtime
                      </span>
                    )}
                    {(record.intervalSeconds ?? 0) > 0 && (
                      <span className="mt-1 block text-xs text-slate-500">
                        {clockDuration(record.intervalSeconds)} interval
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge value={record.status} />
                  </td>
                  {manager && (
                    <td className="px-5 py-4">
                      {(record.employee._id ?? record.employee.id) !== (user._id ?? user.id) && (
                        <button
                          className="inline-flex items-center gap-1 font-bold text-gold-dark"
                          onClick={() => setEditing(record)}
                        >
                          <Pencil className="size-4" /> Adjust
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No attendance records"
          description="Attendance will appear after the first check-in."
        />
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Correct attendance">
        {editing && <AdjustmentForm record={editing} onSubmit={saveAdjustment} busy={busy} />}
      </Modal>
      <Modal
        open={scheduleSetupOpen}
        onClose={() => setScheduleSetupOpen(false)}
        title="Add company work schedule"
        description="Employees can choose from active schedules available to their department."
        size="max-w-3xl"
      >
        <QuickScheduleForm onSubmit={createDefaultSchedule} busy={busy} />
      </Modal>
    </div>
  );
}
