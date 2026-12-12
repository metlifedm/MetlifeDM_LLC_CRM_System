import { CircleCheck, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { resetPassword } from './auth.service.js';

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(
    () => new URLSearchParams(location.hash.replace(/^#/, '')).get('token') || '',
  );
  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (location.hash) navigate('/reset-password', { replace: true });
  }, [location.hash, navigate]);

  async function submit(event) {
    event.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setError('Password confirmation does not match');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await resetPassword({ token, ...form });
      setComplete(true);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-6 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.25em] text-gold-dark">
          MetlifeDM LLC
        </p>
        {complete ? (
          <div className="mt-8">
            <CircleCheck className="size-12 text-emerald-600" />
            <h1 className="mt-5 text-3xl font-black text-navy dark:text-white">Password updated</h1>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              Existing sessions were revoked. Sign in again with your new password.
            </p>
            <Link
              className="mt-7 inline-flex rounded-xl bg-navy px-5 py-3 font-bold text-white"
              to="/login"
            >
              Continue to sign in
            </Link>
          </div>
        ) : !token ? (
          <div className="mt-8">
            <KeyRound className="size-12 text-red-500" />
            <h1 className="mt-5 text-3xl font-black text-navy dark:text-white">
              Reset link missing
            </h1>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              Request a new password reset link to continue.
            </p>
            <Link
              className="mt-7 inline-flex rounded-xl bg-navy px-5 py-3 font-bold text-white"
              to="/forgot-password"
            >
              Request new link
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-3xl font-black text-navy dark:text-white">
              Choose a new password
            </h1>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              Use at least 12 characters with upper/lowercase, a number, and a symbol.
            </p>
            <form className="mt-8 space-y-5" onSubmit={submit}>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                New password
                <input
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-gold focus:ring-4 focus:ring-gold/15 dark:border-slate-700 dark:bg-slate-800"
                  type="password"
                  autoComplete="new-password"
                  minLength="12"
                  required
                  value={form.newPassword}
                  onChange={(event) => setForm({ ...form, newPassword: event.target.value })}
                />
              </label>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Confirm password
                <input
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-gold focus:ring-4 focus:ring-gold/15 dark:border-slate-700 dark:bg-slate-800"
                  type="password"
                  autoComplete="new-password"
                  minLength="12"
                  required
                  value={form.confirmPassword}
                  onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })}
                />
              </label>
              {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <button
                className="w-full rounded-xl bg-navy px-5 py-3.5 font-bold text-white disabled:opacity-60"
                disabled={busy}
              >
                {busy ? 'Updating…' : 'Reset password'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
