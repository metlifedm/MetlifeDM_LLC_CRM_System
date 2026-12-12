import { CalendarDays, Check, Plus, X } from 'lucide-react';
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
import { leaveApi } from './hr.service.js';

function dateLabel(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(value),
  );
}

function LeaveForm({ categories, onSubmit, busy }) {
  const [form, setForm] = useState({ category: '', startDate: '', endDate: '', reason: '' });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(form);
      }}
    >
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
              {category.name} ({category.annualAllowance} days/year)
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date">
          <input
            className={inputClass}
            type="date"
            required
            value={form.startDate}
            onChange={(event) => setForm({ ...form, startDate: event.target.value })}
          />
        </Field>
        <Field label="End date">
          <input
            className={inputClass}
            type="date"
            required
            min={form.startDate}
            value={form.endDate}
            onChange={(event) => setForm({ ...form, endDate: event.target.value })}
          />
        </Field>
      </div>
      <Field label="Reason">
        <textarea
          className={inputClass}
          required
          rows="4"
          value={form.reason}
          onChange={(event) => setForm({ ...form, reason: event.target.value })}
        />
      </Field>
      <button className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white" disabled={busy}>
        Submit leave request
      </button>
    </form>
  );
}

export function LeavePage() {
  const user = useSelector((state) => state.auth.user);
  const userId = user._id ?? user.id;
  const manager = user.role !== 'employee';
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [balances, setBalances] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [requestData, categoryData, balanceData] = await Promise.all([
        leaveApi.list({ status, limit: 100 }),
        leaveApi.categories(),
        leaveApi.balances({}),
      ]);
      setRequests(requestData.requests);
      setCategories(categoryData.categories);
      setBalances(balanceData.balances);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [status]);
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
    await act(() => leaveApi.create(payload));
    setOpen(false);
  }
  function review(id, decision) {
    const note = window.prompt(
      decision === 'approved' ? 'Optional approval note' : 'Reason for rejection',
      '',
    );
    if (note === null) return;
    act(() => leaveApi.review(id, decision, note || undefined));
  }
  function cancel(id) {
    const reason = window.prompt('Optional cancellation reason', '');
    if (reason === null) return;
    act(() => leaveApi.cancel(id, reason || undefined));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HR operations"
        title="Leave management"
        description="Apply for leave, track yearly balances, and manage department approval workflows."
        action={
          <button
            className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            disabled={!categories.length}
            onClick={() => setOpen(true)}
          >
            <Plus className="size-4" /> Request leave
          </button>
        }
      />
      <ErrorBanner message={error} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {balances.map((balance) => (
          <article
            key={balance.category._id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm font-bold text-gold-dark">{balance.category.name}</p>
            <p className="mt-2 text-3xl font-black text-navy dark:text-white">
              {balance.available}
            </p>
            <p className="text-xs text-slate-500">
              days available · {balance.used} used of{' '}
              {balance.entitlement + balance.carriedForward + balance.adjustment}
            </p>
          </article>
        ))}
      </div>
      <div className="max-w-52">
        <select
          className={`${inputClass} mt-0`}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All request states</option>
          {['pending', 'approved', 'rejected', 'cancelled'].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <LoadingState />
      ) : requests.length ? (
        <div className="space-y-3">
          {requests.map((request) => {
            const own = (request.employee._id ?? request.employee.id) === userId;
            return (
              <article
                key={request._id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-gold">
                  <CalendarDays className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-black text-navy dark:text-white">
                      {request.employee.firstName} {request.employee.lastName}
                    </p>
                    <span className="text-xs font-bold text-gold-dark">
                      {request.requestNumber}
                    </span>
                    <StatusBadge value={request.status} />
                  </div>
                  <p className="mt-1 text-sm font-semibold">
                    {request.category.name} · {dateLabel(request.startDate)} –{' '}
                    {dateLabel(request.endDate)} · {request.days} day(s)
                  </p>
                  <p className="mt-1 text-sm text-slate-500">{request.reason}</p>
                  {request.reviewNote && (
                    <p className="mt-1 text-xs text-slate-500">Review: {request.reviewNote}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {manager && !own && request.status === 'pending' && (
                    <>
                      <button
                        disabled={busy}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                        onClick={() => review(request._id, 'approved')}
                      >
                        <Check className="size-4" /> Approve
                      </button>
                      <button
                        disabled={busy}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white"
                        onClick={() => review(request._id, 'rejected')}
                      >
                        <X className="size-4" /> Reject
                      </button>
                    </>
                  )}
                  {own && request.status === 'pending' && (
                    <button
                      disabled={busy}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold dark:border-slate-700"
                      onClick={() => cancel(request._id)}
                    >
                      Cancel request
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No leave requests"
          description="New applications and approval decisions will appear here."
        />
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Request leave">
        <LeaveForm categories={categories} onSubmit={create} busy={busy} />
      </Modal>
    </div>
  );
}
