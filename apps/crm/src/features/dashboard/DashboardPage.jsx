import {
  Activity,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckCircle2,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { loadDashboard } from './dashboard.slice.js';

const roleLabels = { ceo: 'CEO', supervisor: 'Supervisors', employee: 'Employees' };
const actionLabels = {
  'auth.bootstrap.completed': 'Initial CEO account created',
  'auth.login.succeeded': 'Signed in successfully',
  'auth.login.failed': 'Sign-in attempt failed',
  'auth.login.blocked': 'Blocked sign-in attempt',
  'auth.logout': 'Signed out',
  'auth.logout_all': 'Signed out all sessions',
  'auth.password.changed': 'Password changed',
  'user.created': 'Company account created',
  'user.role.changed': 'Account role changed',
};

const metricDefinitions = {
  ceo: [
    ['totalUsers', 'Total people', UsersRound, 'All company accounts'],
    ['activeUsers', 'Active people', UserRoundCheck, 'Accounts currently enabled'],
    ['supervisors', 'Supervisors', Building2, 'Management accounts'],
    ['activeSessions', 'Active sessions', Activity, 'Company-wide signed-in sessions'],
  ],
  supervisor: [
    ['departmentsManaged', 'Departments', Building2, 'Authorized departments'],
    ['teamMembers', 'Team members', UsersRound, 'People in your scope'],
    ['activeTeamMembers', 'Active members', UserRoundCheck, 'Enabled team accounts'],
    ['activeSessions', 'My sessions', Activity, 'Your current active sessions'],
  ],
  employee: [
    ['assignedProjects', 'My projects', BriefcaseBusiness, 'Projects assigned directly or by team'],
    ['openTasks', 'Open tasks', ListChecks, 'Tasks requiring your attention'],
    ['dueSoon', 'Due soon', CalendarClock, 'Tasks due within the next seven days'],
    ['profileCompleteness', 'Profile complete', UserRoundCheck, 'Current profile coverage', '%'],
  ],
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function MetricCard({ definition, value }) {
  const [, label, Icon, helper, suffix] = definition;
  const displayValue =
    typeof value === 'string' ? value.replace('_', ' ') : `${value ?? 0}${suffix ?? ''}`;
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-black capitalize tracking-tight text-navy dark:text-white">
            {displayValue}
          </p>
        </div>
        <span className="grid size-11 place-items-center rounded-xl bg-navy/5 text-navy transition group-hover:bg-navy group-hover:text-gold dark:bg-slate-800 dark:text-gold">
          <Icon className="size-5" strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{helper}</p>
    </article>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true">
      <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="h-80 rounded-2xl bg-slate-200 xl:col-span-3 dark:bg-slate-800" />
        <div className="h-80 rounded-2xl bg-slate-200 xl:col-span-2 dark:bg-slate-800" />
      </div>
    </div>
  );
}

function ActivityFeed({ events }) {
  if (!events.length)
    return (
      <div className="grid min-h-56 place-items-center text-center">
        <div>
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
            <Activity className="size-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
            No recent account activity
          </p>
          <p className="mt-1 text-xs text-slate-500">Security events will appear here.</p>
        </div>
      </div>
    );

  return (
    <div className="space-y-1">
      {events.map((event) => (
        <div
          key={event.id}
          className="flex gap-3 rounded-xl px-2 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70"
        >
          <span
            className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${event.outcome === 'failure' ? 'bg-red-50 text-red-600 dark:bg-red-950/40' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40'}`}
          >
            {event.outcome === 'failure' ? (
              <Activity className="size-4" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {actionLabels[event.action] || event.action}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {event.actor?.name || 'System'} ·{' '}
              {new Intl.DateTimeFormat(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(new Date(event.createdAt))}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmployeeWork({ assignedWork }) {
  const projects = assignedWork?.projects ?? [];
  const tasks = assignedWork?.tasks ?? [];
  return (
    <section className="grid gap-6 xl:grid-cols-2" aria-label="Assigned work">
      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-navy dark:text-white">Assigned projects</h2>
            <p className="mt-1 text-sm text-slate-500">Direct and team-based project access</p>
          </div>
          <Link
            className="inline-flex items-center gap-1 text-sm font-bold text-gold-dark"
            to="/projects"
          >
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-4 space-y-2">
          {projects.length ? (
            projects.map((project) => (
              <Link
                key={project.id}
                className="block rounded-xl border border-slate-200 p-4 transition hover:border-gold hover:bg-amber-50/30 dark:border-slate-700 dark:hover:bg-slate-800"
                to="/projects"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gold-dark">{project.projectNumber}</p>
                    <p className="truncate font-bold text-navy dark:text-white">{project.name}</p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {project.client || 'Internal project'}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {project.status.replaceAll('_', ' ')}
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gold"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">{project.progress}% complete</p>
              </Link>
            ))
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
              No projects are assigned to you yet.
            </p>
          )}
        </div>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-navy dark:text-white">Open tasks</h2>
            <p className="mt-1 text-sm text-slate-500">Your current project assignments</p>
          </div>
          <Link
            className="inline-flex items-center gap-1 text-sm font-bold text-gold-dark"
            to="/tasks"
          >
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-4 space-y-2">
          {tasks.length ? (
            tasks.map((task) => (
              <Link
                key={task.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-gold hover:bg-amber-50/30 dark:border-slate-700 dark:hover:bg-slate-800"
                to="/tasks"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gold-dark">{task.taskNumber}</p>
                  <p className="truncate font-bold text-navy dark:text-white">{task.title}</p>
                  <p className="mt-1 truncate text-xs text-slate-500">{task.project}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] font-black uppercase text-slate-500">{task.priority}</p>
                  <p className="mt-1 text-xs font-semibold capitalize text-slate-600 dark:text-slate-300">
                    {task.status.replaceAll('_', ' ')}
                  </p>
                </div>
              </Link>
            ))
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
              No open tasks are assigned to you.
            </p>
          )}
        </div>
      </article>
    </section>
  );
}

export function DashboardPage() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const { data, status, error } = useSelector((state) => state.dashboard);

  useEffect(() => {
    if (status === 'idle') dispatch(loadDashboard());
  }, [dispatch, status]);

  if (status === 'loading' || status === 'idle') return <DashboardSkeleton />;
  if (status === 'failed')
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-900/60 dark:bg-red-950/20">
        <p className="font-bold text-red-800 dark:text-red-300">Dashboard unavailable</p>
        <p className="mt-2 text-sm text-red-700 dark:text-red-400">{error}</p>
        <button
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white"
          type="button"
          onClick={() => dispatch(loadDashboard())}
        >
          <RefreshCw className="size-4" />
          Try again
        </button>
      </div>
    );

  const definitions = metricDefinitions[data.scope];
  const chartData = data.roleDistribution
    .filter((item) => item.count > 0)
    .map((item) => ({ name: roleLabels[item.role], count: item.count }));

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-navy px-6 py-7 text-white shadow-xl shadow-navy/10 sm:px-8">
        <div className="absolute -right-16 -top-20 size-64 rounded-full border-[36px] border-white/5" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
              {roleLabels[data.scope]} workspace
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
              {greeting()}, {user.firstName}.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Here is the current account and team overview from your authorized company data.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-300">
            <p className="font-semibold text-white">Live workspace summary</p>
            <p className="mt-1">
              Updated{' '}
              {new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(
                new Date(data.generatedAt),
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Dashboard metrics">
        {definitions.map((definition) => (
          <MetricCard
            key={definition[0]}
            definition={definition}
            value={data.metrics[definition[0]]}
          />
        ))}
      </section>

      {data.scope === 'employee' && <EmployeeWork assignedWork={data.assignedWork} />}

      <section className="grid gap-6 xl:grid-cols-5">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold text-navy dark:text-white">
                {data.scope === 'employee' ? 'Account health' : 'People by role'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {data.scope === 'employee'
                  ? 'Your current profile and security posture'
                  : 'Real account distribution in your authorized scope'}
              </p>
            </div>
          </div>
          {chartData.length ? (
            <div className="mt-6 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }}
                  />
                  <Bar dataKey="count" fill="#0a2342" radius={[8, 8, 0, 0]} maxBarSize={64} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 grid h-64 place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <div>
                <ShieldCheck className="mx-auto size-9 text-gold-dark" />
                <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                  Your account is protected
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Profile completeness: {data.account.profileCompleteness}%
                </p>
              </div>
            </div>
          )}
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-navy dark:text-white">Recent activity</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Security events within your access scope
          </p>
          <div className="mt-3 max-h-72 overflow-y-auto">
            <ActivityFeed events={data.recentActivity} />
          </div>
        </article>
      </section>
    </div>
  );
}
