import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppErrorBoundary } from '../components/AppErrorBoundary.jsx';
import { AuthInitializer, ProtectedRoute, RequireRole } from '../features/auth/AuthGate.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { NotificationProvider } from '../features/communication/NotificationProvider.jsx';
import { CrmLayout } from '../layouts/CrmLayout.jsx';

const ChangePasswordPage = lazy(() =>
  import('../features/auth/ChangePasswordPage.jsx').then((module) => ({
    default: module.ChangePasswordPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import('../features/auth/ForgotPasswordPage.jsx').then((module) => ({
    default: module.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('../features/auth/ResetPasswordPage.jsx').then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage.jsx').then((module) => ({
    default: module.DashboardPage,
  })),
);
const ProfilePage = lazy(() =>
  import('../features/profile/ProfilePage.jsx').then((module) => ({
    default: module.ProfilePage,
  })),
);
const SecurityPage = lazy(() =>
  import('../features/security/SecurityPage.jsx').then((module) => ({
    default: module.SecurityPage,
  })),
);
const EmployeesPage = lazy(() =>
  import('../features/organization/EmployeesPage.jsx').then((module) => ({
    default: module.EmployeesPage,
  })),
);
const DepartmentsPage = lazy(() =>
  import('../features/organization/DepartmentsPage.jsx').then((module) => ({
    default: module.DepartmentsPage,
  })),
);
const TeamsPage = lazy(() =>
  import('../features/organization/TeamsPage.jsx').then((module) => ({
    default: module.TeamsPage,
  })),
);
const LeadsPage = lazy(() =>
  import('../features/work/LeadsPage.jsx').then((module) => ({ default: module.LeadsPage })),
);
const ClientsPage = lazy(() =>
  import('../features/work/ClientsPage.jsx').then((module) => ({ default: module.ClientsPage })),
);
const ProjectsIndexPage = lazy(() =>
  import('../features/work/ProjectsIndexPage.jsx').then((module) => ({
    default: module.ProjectsIndexPage,
  })),
);
const ProjectDetailPage = lazy(() =>
  import('../features/work/ProjectDetailPage.jsx').then((module) => ({
    default: module.ProjectDetailPage,
  })),
);
const TasksPage = lazy(() =>
  import('../features/work/TasksPage.jsx').then((module) => ({ default: module.TasksPage })),
);
const AttendancePage = lazy(() =>
  import('../features/hr/AttendancePage.jsx').then((module) => ({
    default: module.AttendancePage,
  })),
);
const LeavePage = lazy(() =>
  import('../features/hr/LeavePage.jsx').then((module) => ({ default: module.LeavePage })),
);
const HrOperationsPage = lazy(() =>
  import('../features/hr/HrOperationsPage.jsx').then((module) => ({
    default: module.HrOperationsPage,
  })),
);
const MessagesPage = lazy(() =>
  import('../features/communication/MessagesPage.jsx').then((module) => ({
    default: module.MessagesPage,
  })),
);
const AnnouncementsPage = lazy(() =>
  import('../features/communication/AnnouncementsPage.jsx').then((module) => ({
    default: module.AnnouncementsPage,
  })),
);
const NotificationsPage = lazy(() =>
  import('../features/communication/NotificationsPage.jsx').then((module) => ({
    default: module.NotificationsPage,
  })),
);
const FinancePage = lazy(() =>
  import('../features/finance/FinancePage.jsx').then((module) => ({
    default: module.FinancePage,
  })),
);
const DocumentsPage = lazy(() =>
  import('../features/finance/DocumentsPage.jsx').then((module) => ({
    default: module.DocumentsPage,
  })),
);
const ReportsPage = lazy(() =>
  import('../features/finance/ReportsPage.jsx').then((module) => ({
    default: module.ReportsPage,
  })),
);

function RouteLoading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true">
      <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-36 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
    </div>
  );
}

function UnauthorizedPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center dark:bg-slate-950">
      <div>
        <p className="text-sm font-bold uppercase tracking-widest text-gold-dark">
          Access restricted
        </p>
        <h1 className="mt-3 text-4xl font-bold text-navy dark:text-white">
          You do not have permission for this page.
        </h1>
      </div>
    </main>
  );
}

export function App() {
  return (
    <AuthInitializer>
      <AppErrorBoundary>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <NotificationProvider>
                    <CrmLayout />
                  </NotificationProvider>
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="departments" element={<DepartmentsPage />} />
              <Route path="teams" element={<TeamsPage />} />
              <Route path="leads" element={<LeadsPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="projects" element={<ProjectsIndexPage />} />
              <Route path="projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="leave" element={<LeavePage />} />
              <Route
                path="hr"
                element={
                  <RequireRole roles={['ceo', 'supervisor']}>
                    <HrOperationsPage />
                  </RequireRole>
                }
              />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="finance" element={<FinancePage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="security" element={<SecurityPage />} />
              <Route path="change-password" element={<ChangePasswordPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppErrorBoundary>
    </AuthInitializer>
  );
}
