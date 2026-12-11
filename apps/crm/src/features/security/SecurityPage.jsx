import { KeyRound, LogOut, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { logoutAllUser } from '../auth/auth.slice.js';
import { loadDashboard } from '../dashboard/dashboard.slice.js';

export function SecurityPage() {
  const dispatch = useDispatch();
  const authStatus = useSelector((state) => state.auth.status);
  const dashboard = useSelector((state) => state.dashboard);

  useEffect(() => {
    if (dashboard.status === 'idle') dispatch(loadDashboard());
  }, [dashboard.status, dispatch]);

  const activeSessions = dashboard.data?.account?.activeSessions;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold text-gold-dark">Account protection</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-navy dark:text-white">
          Security
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Manage your password and authenticated sessions.
        </p>
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
            <ShieldCheck className="size-6" />
          </span>
          <h2 className="mt-5 text-lg font-bold text-navy dark:text-white">Password protection</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Changing your password revokes every other refresh session and immediately invalidates
            their access tokens.
          </p>
          <Link
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            to="/change-password"
          >
            <KeyRound className="size-4" />
            Change password
          </Link>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
            <MonitorSmartphone className="size-6" />
          </span>
          <h2 className="mt-5 text-lg font-bold text-navy dark:text-white">Active sessions</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
            {typeof activeSessions === 'number'
              ? `${activeSessions} active session${activeSessions === 1 ? '' : 's'} currently belong to your account.`
              : 'Loading your current session count…'}
          </p>
          <button
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"
            type="button"
            disabled={authStatus === 'loading'}
            onClick={() => {
              if (window.confirm('Sign out every active session, including this one?'))
                dispatch(logoutAllUser());
            }}
          >
            <LogOut className="size-4" />
            Sign out all devices
          </button>
        </article>
      </section>
    </div>
  );
}
