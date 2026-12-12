import { ArrowLeft, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from './auth.service.js';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await requestPasswordReset(email);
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
            <span className="grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <MailCheck className="size-6" />
            </span>
            <h1 className="mt-5 text-3xl font-black text-navy dark:text-white">Check your email</h1>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              If an eligible account exists, a time-limited reset link will be sent. The message may
              take a few minutes to arrive.
            </p>
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-3xl font-black text-navy dark:text-white">Reset password</h1>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              Enter your company email to request a secure reset link.
            </p>
            <form className="mt-8 space-y-5" onSubmit={submit}>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Work email
                <input
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-gold focus:ring-4 focus:ring-gold/15 dark:border-slate-700 dark:bg-slate-800"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <button
                className="w-full rounded-xl bg-navy px-5 py-3.5 font-bold text-white disabled:opacity-60"
                disabled={busy}
              >
                {busy ? 'Requesting…' : 'Send reset link'}
              </button>
            </form>
          </>
        )}
        <Link
          className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-navy dark:text-gold"
          to="/login"
        >
          <ArrowLeft className="size-4" />
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
