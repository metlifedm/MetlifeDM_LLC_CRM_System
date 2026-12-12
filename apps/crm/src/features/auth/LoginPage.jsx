import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { clearAuthError, loginUser } from './auth.slice.js';

export function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, status, error } = useSelector((state) => state.auth);
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const destination = location.state?.from?.pathname || '/';

  useEffect(() => () => dispatch(clearAuthError()), [dispatch]);

  if (user) return <Navigate to={destination} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(loginUser(credentials));
    if (loginUser.fulfilled.match(result)) navigate(destination, { replace: true });
  }

  return (
    <main className="grid min-h-screen bg-slate-100 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hidden bg-navy p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <p className="text-sm font-bold uppercase tracking-[0.28em] text-gold">MetlifeDM LLC</p>
        <div className="max-w-xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-gold">
            Business command center
          </p>
          <h1 className="mt-5 text-5xl font-bold leading-tight">
            One secure place to run the company.
          </h1>
          <p className="mt-6 text-lg leading-8 text-slate-300">
            Manage your teams, client work, operations, and decisions through a single role-aware
            platform.
          </p>
        </div>
        <p className="text-sm text-slate-400">Authorized MetlifeDM personnel only</p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/70 sm:p-10">
          <div className="mb-9 lg:hidden">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-gold-dark">
              MetlifeDM LLC
            </p>
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-navy">Welcome back</h2>
          <p className="mt-2 text-slate-600">Sign in with your company account.</p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <label className="block text-sm font-semibold text-slate-700">
              Work email
              <input
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                type="email"
                autoComplete="email"
                required
                value={credentials.email}
                onChange={(event) => setCredentials({ ...credentials, email: event.target.value })}
              />
            </label>
            <div className="text-right">
              <Link className="text-sm font-bold text-navy hover:underline" to="/forgot-password">
                Forgot password?
              </Link>
            </div>
            <label className="block text-sm font-semibold text-slate-700">
              Password
              <input
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                type="password"
                autoComplete="current-password"
                required
                value={credentials.password}
                onChange={(event) =>
                  setCredentials({ ...credentials, password: event.target.value })
                }
              />
            </label>
            {error && (
              <div
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                role="alert"
              >
                {error}
              </div>
            )}
            <button
              className="w-full rounded-xl bg-navy px-5 py-3.5 font-bold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-navy/20 disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              disabled={status === 'loading'}
            >
              {status === 'loading' ? 'Signing in…' : 'Sign in securely'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
