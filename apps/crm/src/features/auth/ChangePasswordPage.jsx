import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { changeUserPassword, clearAuthError } from './auth.slice.js';

export function ChangePasswordPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { status, error, user } = useSelector((state) => state.auth);
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => () => dispatch(clearAuthError()), [dispatch]);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(changeUserPassword(passwords));
    if (changeUserPassword.fulfilled.match(result)) navigate('/', { replace: true });
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-6">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/70 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.25em] text-gold-dark">
          Account security
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-navy">Change your password</h1>
        <p className="mt-3 text-slate-600">
          Use at least 12 characters with uppercase, lowercase, number, and special characters.
          Changing it signs out your other sessions.
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          {[
            ['currentPassword', 'Current password', 'current-password'],
            ['newPassword', 'New password', 'new-password'],
            ['confirmPassword', 'Confirm new password', 'new-password'],
          ].map(([name, label, autoComplete]) => (
            <label key={name} className="block text-sm font-semibold text-slate-700">
              {label}
              <input
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
                type="password"
                name={name}
                autoComplete={autoComplete}
                required
                minLength={name === 'currentPassword' ? 1 : 12}
                value={passwords[name]}
                onChange={(event) => setPasswords({ ...passwords, [name]: event.target.value })}
              />
            </label>
          ))}

          {error && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <button
              className="flex-1 rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              disabled={status === 'loading'}
            >
              {status === 'loading' ? 'Updating…' : 'Update password'}
            </button>
            {!user.mustChangePassword && (
              <button
                className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-navy"
                type="button"
                onClick={() => navigate(-1)}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
