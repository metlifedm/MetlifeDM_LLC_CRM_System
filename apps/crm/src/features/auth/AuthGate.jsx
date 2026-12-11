import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { restoreAuthSession } from './auth.slice.js';

function LoadingScreen() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50" aria-busy="true">
      <div className="flex items-center gap-3 text-sm font-semibold text-navy">
        <span className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-gold" />
        Securing your session…
      </div>
    </main>
  );
}

export function AuthInitializer({ children }) {
  const dispatch = useDispatch();
  const initialized = useSelector((state) => state.auth.initialized);

  useEffect(() => {
    if (!initialized) dispatch(restoreAuthSession());
  }, [dispatch, initialized]);

  return initialized ? children : <LoadingScreen />;
}

export function ProtectedRoute({ children }) {
  const user = useSelector((state) => state.auth.user);
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  return children;
}

export function RequireRole({ roles, children }) {
  const user = useSelector((state) => state.auth.user);
  return roles.includes(user?.role) ? children : <Navigate to="/unauthorized" replace />;
}
