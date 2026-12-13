import {
  Archive,
  ArrowLeft,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  Pencil,
  Plus,
  Target,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { inputClass, Modal } from '../../components/Modal.jsx';
import { ErrorBanner, LoadingState, StatusBadge } from '../../components/OrganizationUI.jsx';
import { departmentsApi, employeesApi, teamsApi } from '../organization/organization.service.js';
import { ProjectContributions } from './ProjectContributions.jsx';
import { ProjectForm } from './ProjectsPage.jsx';
import { clientsApi, projectsApi, tasksApi } from './work.service.js';

const TABS = ['overview', 'logs', 'tasks', 'details'];
const TASK_STATUSES = ['todo', 'in_progress', 'submitted', 'approved', 'rejected', 'revision'];

function emptyContributions() {
  return {
    contributions: [],
    summary: { count: 0, totalMinutes: 0, contributorCount: 0, visibility: 'self' },
    pagination: { page: 1, pages: 1, total: 0 },
  };
}

function personName(person) {
  return [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Not assigned';
}

function identifier(value) {
  return (value?._id ?? value)?.toString();
}

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const isManagementRole = user.role !== 'employee';
  const canArchive = user.role === 'ceo';
  const requestedTab = searchParams.get('tab');
  const activeTab = TABS.includes(requestedTab) ? requestedTab : 'overview';
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [contributions, setContributions] = useState(emptyContributions);
  const [references, setReferences] = useState({
    clients: [],
    employees: [],
    departments: [],
    teams: [],
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [milestone, setMilestone] = useState({ title: '', dueDate: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [projectData, contributionData, taskData] = await Promise.all([
        projectsApi.get(projectId),
        projectsApi.contributions(projectId, { limit: 100 }),
        tasksApi.list({ project: projectId, limit: 100 }),
      ]);
      setProject(projectData.project);
      setContributions(contributionData);
      setTasks(taskData.tasks);
      if (isManagementRole) {
        const [clientData, employeeData, departmentData, teamData] = await Promise.all([
          clientsApi.list({ limit: 100 }),
          employeesApi.list({ limit: 100 }),
          departmentsApi.list(),
          teamsApi.list(),
        ]);
        setReferences({
          clients: clientData.clients,
          employees: employeeData.employees,
          departments: departmentData.departments,
          teams: teamData.teams,
        });
      }
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [isManagementRole, projectId]);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function selectTab(tab) {
    setSearchParams(tab === 'overview' ? {} : { tab }, { replace: true });
  }

  async function addContribution(payload) {
    setBusy(true);
    try {
      await projectsApi.addContribution(projectId, payload);
      setContributions(await projectsApi.contributions(projectId, { limit: 100 }));
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function loadMoreContributions() {
    if (contributions.pagination.page >= contributions.pagination.pages) return;
    setLoadingMore(true);
    try {
      const next = await projectsApi.contributions(projectId, {
        page: contributions.pagination.page + 1,
        limit: 100,
      });
      setContributions((current) => ({
        ...next,
        contributions: [...current.contributions, ...next.contributions],
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function updateProject(payload) {
    setBusy(true);
    try {
      const data = await projectsApi.update(projectId, payload);
      setProject(data.project);
      setEditOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function archiveProject() {
    if (!window.confirm(`Archive ${project.name} and hide all of its active tasks?`)) return;
    setBusy(true);
    try {
      await projectsApi.archive(projectId);
      navigate('/projects', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  }

  async function addMilestone(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await projectsApi.addMilestone(projectId, {
        title: milestone.title,
        dueDate: milestone.dueDate || undefined,
        status: 'pending',
      });
      setProject(data.project);
      setMilestone({ title: '', dueDate: '' });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const groupedTasks = useMemo(
    () =>
      Object.fromEntries(
        TASK_STATUSES.map((status) => [status, tasks.filter((task) => task.status === status)]),
      ),
    [tasks],
  );

  if (loading) return <LoadingState />;
  if (!project) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error || 'Project was not found.'} />
        <button
          className="font-bold text-navy dark:text-white"
          onClick={() => navigate('/projects')}
        >
          Back to projects
        </button>
      </div>
    );
  }

  const assignedDepartments = [user.department, ...(user.authorizedDepartments ?? [])]
    .map(identifier)
    .filter(Boolean);
  const isProjectManager = identifier(project.manager) === user.id;
  const canEditProject =
    user.role === 'ceo' ||
    isProjectManager ||
    (user.role === 'supervisor' && assignedDepartments.includes(identifier(project.department)));
  const canManageMilestones = user.role === 'ceo' || isProjectManager;

  return (
    <div className="space-y-5">
      <ErrorBanner message={error} />
      <button
        className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-navy dark:hover:text-white"
        onClick={() => navigate('/projects')}
      >
        <ArrowLeft className="size-4" /> Back to projects
      </button>

      <section className="overflow-hidden rounded-3xl bg-navy text-white shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-5 p-6 sm:p-8">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-gold">
              {project.projectNumber}
            </p>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">{project.name}</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              {project.description || `${project.client?.name} · ${project.serviceCategory}`}
            </p>
          </div>
          {canEditProject && (
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold hover:bg-white/10"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-4" /> Edit project
              </button>
              {canArchive && (
                <button
                  className="inline-flex items-center gap-2 rounded-xl border border-red-300/40 px-4 py-2.5 text-sm font-bold text-red-100 hover:bg-red-500/20"
                  disabled={busy}
                  onClick={archiveProject}
                >
                  <Archive className="size-4" /> Archive
                </button>
              )}
            </div>
          )}
        </div>
        <div className="grid border-t border-white/10 sm:grid-cols-4">
          <HeroMetric label="Stage" value={<StatusBadge value={project.status} />} />
          <HeroMetric label="Progress" value={`${project.progress}%`} />
          <HeroMetric
            label="Target date"
            value={project.deadline ? new Date(project.deadline).toLocaleDateString() : 'No date'}
          />
          <HeroMetric label="Manager" value={personName(project.manager)} />
        </div>
      </section>

      <nav
        className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
        aria-label="Project sections"
      >
        {[
          ['overview', 'Overview'],
          ['logs', `Contribution logs (${contributions.summary.count})`],
          ['tasks', `Tasks (${tasks.length})`],
          ['details', 'Project details'],
        ].map(([value, label]) => (
          <button
            key={value}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              activeTab === value
                ? 'bg-navy text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            onClick={() => selectTab(value)}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <OverviewTab
          project={project}
          canManageMilestones={canManageMilestones}
          busy={busy}
          milestone={milestone}
          setMilestone={setMilestone}
          onAddMilestone={addMilestone}
        />
      )}
      {activeTab === 'logs' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <ProjectContributions
            data={contributions}
            loading={false}
            loadingMore={loadingMore}
            busy={busy}
            canLog={user.role === 'employee' || user.role === 'supervisor'}
            onAdd={addContribution}
            onLoadMore={loadMoreContributions}
          />
        </section>
      )}
      {activeTab === 'tasks' && <TasksTab groupedTasks={groupedTasks} />}
      {activeTab === 'details' && <DetailsTab project={project} />}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit project"
        size="max-w-3xl"
      >
        <ProjectForm
          key={editOpen ? project.updatedAt : 'closed'}
          initial={project}
          clients={references.clients}
          employees={references.employees}
          departments={references.departments}
          teams={references.teams}
          onSubmit={updateProject}
          busy={busy}
          currentUser={user}
        />
      </Modal>
    </div>
  );
}

function OverviewTab({
  project,
  canManageMilestones,
  busy,
  milestone,
  setMilestone,
  onAddMilestone,
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-black text-navy dark:text-white">Project overview</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600 dark:text-slate-300">
          {project.description || 'No project description has been added.'}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <InfoCard
            icon={CircleDollarSign}
            label="Budget"
            value={`${project.currency} ${Number(project.budget).toLocaleString()}`}
          />
          <InfoCard
            icon={CalendarDays}
            label="Start date"
            value={project.startDate ? new Date(project.startDate).toLocaleDateString() : 'Not set'}
          />
          <InfoCard icon={Target} label="Completion" value={`${project.progress}%`} />
        </div>
        {project.objectives?.length > 0 && (
          <div className="mt-6">
            <h3 className="font-bold text-navy dark:text-white">Objectives</h3>
            <ul className="mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {project.objectives.map((objective) => (
                <li key={objective} className="flex gap-2">
                  <Target className="mt-0.5 size-4 shrink-0 text-gold-dark" />
                  {objective}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-black text-navy dark:text-white">Milestones</h2>
        <div className="mt-4 space-y-2">
          {project.milestones?.length ? (
            project.milestones.map((item) => (
              <div
                key={item._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
              >
                <div>
                  <p className="text-sm font-bold">{item.title}</p>
                  {item.dueDate && (
                    <p className="text-xs text-slate-500">
                      {new Date(item.dueDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <StatusBadge value={item.status} />
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No milestones have been added.</p>
          )}
        </div>
        {canManageMilestones && (
          <form className="mt-4 space-y-3" onSubmit={onAddMilestone}>
            <input
              className={`${inputClass} mt-0`}
              required
              placeholder="Milestone title"
              value={milestone.title}
              onChange={(event) => setMilestone({ ...milestone, title: event.target.value })}
            />
            <div className="flex gap-2">
              <input
                className={`${inputClass} mt-0`}
                type="date"
                value={milestone.dueDate}
                onChange={(event) => setMilestone({ ...milestone, dueDate: event.target.value })}
              />
              <button
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white disabled:opacity-60"
                disabled={busy}
                aria-label="Add milestone"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

function TasksTab({ groupedTasks }) {
  const visibleStatuses = TASK_STATUSES.filter((status) => groupedTasks[status].length > 0);
  return visibleStatuses.length ? (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {visibleStatuses.map((status) => (
        <section key={status} className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-900">
          <header className="flex items-center justify-between px-1 pb-3">
            <h2 className="text-xs font-black uppercase tracking-wider">
              {status.replaceAll('_', ' ')}
            </h2>
            <span className="text-xs font-bold">{groupedTasks[status].length}</span>
          </header>
          <div className="space-y-3">
            {groupedTasks[status].map((task) => (
              <article
                key={task._id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-800"
              >
                <div className="flex justify-between gap-2">
                  <span className="text-xs font-bold text-gold-dark">{task.taskNumber}</span>
                  <span className="text-[10px] font-black uppercase text-slate-500">
                    {task.priority}
                  </span>
                </div>
                <h3 className="mt-1 font-bold text-navy dark:text-white">{task.title}</h3>
                <p className="mt-2 text-xs text-slate-500">
                  Assigned to{' '}
                  {task.assignedTo?.map((person) => person.firstName).join(', ') || 'nobody'}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock3 className="size-3" />
                  {task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline'}
                </p>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  ) : (
    <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
      <h2 className="font-black text-navy dark:text-white">No visible project tasks</h2>
      <p className="mt-1 text-sm text-slate-500">
        Tasks assigned within your access scope will appear here.
      </p>
    </section>
  );
}

function DetailsTab({ project }) {
  const members = [project.manager, ...(project.members ?? [])].filter(
    (person, index, all) =>
      person && all.findIndex((candidate) => candidate._id === person._id) === index,
  );
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-black text-navy dark:text-white">Delivery details</h2>
        <dl className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
          <Detail label="Client" value={project.client?.name} />
          <Detail label="Service" value={project.serviceCategory} />
          <Detail label="Department" value={project.department?.name} />
          <Detail label="Team" value={project.team?.name} />
          <Detail
            label="Start date"
            value={project.startDate ? new Date(project.startDate).toLocaleDateString() : 'Not set'}
          />
          <Detail
            label="Deadline"
            value={project.deadline ? new Date(project.deadline).toLocaleDateString() : 'Not set'}
          />
        </dl>
      </section>
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-gold-dark" />
          <h2 className="text-lg font-black text-navy dark:text-white">Project members</h2>
        </div>
        <div className="mt-4 space-y-2">
          {members.map((member) => (
            <div
              key={member._id}
              className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
            >
              <p className="text-sm font-bold">{personName(member)}</p>
              <p className="text-xs text-slate-500">
                {member.jobTitle || member.employeeId || 'Project member'}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function HeroMetric({ label, value }) {
  return (
    <div className="border-white/10 p-5 sm:border-r last:border-r-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <div className="mt-2 text-sm font-black">{value}</div>
    </div>
  );
}
function InfoCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <Icon className="size-4 text-gold-dark" />
      <p className="mt-2 text-xs text-slate-500">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}
function Detail({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-bold text-navy dark:text-white">{value || 'Not assigned'}</dd>
    </div>
  );
}
