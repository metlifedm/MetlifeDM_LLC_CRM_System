import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthInitializer, ProtectedRoute } from '../features/auth/AuthGate.jsx';
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { logoutUser } from '../features/auth/auth.slice.js';

function AccountHome() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-900">
      <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
        <div className="h-2 bg-gold" />
        <div className="p-8 sm:p-12">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-gold-dark">
            MetlifeDM LLC
          </p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-navy">
            Welcome, {user.firstName}.
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-600">
            Your secure {user.role} session is active. Role-specific dashboards and navigation
            arrive in Phase 3.
          </p>
          {user.mustChangePassword && (
            <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              Your account uses a temporary password. Change it before continuing with company work.
            </p>
          )}
          <button
            className="mt-8 rounded-xl border border-slate-300 px-5 py-3 font-semibold text-navy transition hover:bg-slate-100"
            type="button"
            onClick={() => dispatch(logoutUser())}
          >
            Sign out
          </button>
          <Link
            className="ml-3 inline-flex rounded-xl px-5 py-3 font-semibold text-navy transition hover:bg-slate-100"
            to="/change-password"
          >
            Change password
          </Link>
        </div>
      </section>
    </main>
  );
}

function UnauthorizedPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center">
      <div>
        <p className="text-sm font-bold uppercase tracking-widest text-gold-dark">
          Access restricted
        </p>
        <h1 className="mt-3 text-4xl font-bold text-navy">
          You don’t have permission for this page.
        </h1>
      </div>
    </main>
  );
}

export function App() {
  return (
    <AuthInitializer>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route
          path="/change-password"
          element={
            <ProtectedRoute>
              <ChangePasswordPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AccountHome />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthInitializer>
  );
}
