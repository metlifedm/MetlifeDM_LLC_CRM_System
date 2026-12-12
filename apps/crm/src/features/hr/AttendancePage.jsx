import { CalendarCheck2, Clock3, LogIn, LogOut, Pencil } from 'lucide-react';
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
import { attendanceApi } from './hr.service.js';

function formatDateTime(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(value),
      )
    : '—';
}
function duration(minutes = 0) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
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

export function AttendancePage() {
  const user = useSelector((state) => state.auth.user);
  const manager = user.role !== 'employee';
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [today, setToday] = useState(null);
  const [scheduleMessage, setScheduleMessage] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [year, monthNumber] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const [listResult, summaryResult, todayResult] = await Promise.allSettled([
      attendanceApi.list({ from: `${month}-01`, to: `${month}-${lastDay}`, limit: 100 }),
      attendanceApi.summary({ month }),
      attendanceApi.today(),
    ]);
    if (listResult.status === 'fulfilled') setRecords(listResult.value.records);
    else setError(listResult.reason.message);
    if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value.summary);
    if (todayResult.status === 'fulfilled') {
      setToday(todayResult.value);
      setScheduleMessage('');
    } else {
      setToday(null);
      setScheduleMessage(todayResult.reason.message);
    }
    setLoading(false);
  }, [month]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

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

  const stats = [
    ['Present', summary.present ?? 0],
    ['Late', summary.late ?? 0],
    ['Half days', summary.halfDays ?? 0],
    ['Hours worked', Math.round(((summary.workedMinutes ?? 0) / 60) * 10) / 10],
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workforce operations"
        title="Attendance"
        description="Server-timed check-ins, working hours, monthly summaries, and scoped team reports."
        action={
          today?.attendance?.checkInAt ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
              disabled={busy || today.attendance.checkOutAt}
              onClick={() => attendanceAction(() => attendanceApi.checkOut())}
            >
              <LogOut className="size-4" />
              {today.attendance.checkOutAt ? 'Shift completed' : 'Check out'}
            </button>
          ) : (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
              disabled={busy || !today}
              onClick={() => attendanceAction(() => attendanceApi.checkIn())}
            >
              <LogIn className="size-4" /> Check in
            </button>
          )
        }
      />
      <ErrorBanner message={error || scheduleMessage} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
      {today && (
        <section className="grid gap-4 rounded-2xl border border-gold/30 bg-gold/5 p-5 md:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase text-gold-dark">Today</p>
            <p className="mt-1 font-black text-navy dark:text-white">{today.workDate}</p>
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
                <th className="px-5 py-4">Check-in / out</th>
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
                  <td className="px-5 py-4 text-slate-500">
                    {formatDateTime(record.checkInAt)}
                    <br />
                    {formatDateTime(record.checkOutAt)}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="size-4" />
                      {duration(record.workedMinutes)}
                    </span>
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
    </div>
  );
}
