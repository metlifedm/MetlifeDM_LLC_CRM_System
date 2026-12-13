import { Plus, Search, Target } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/OrganizationUI.jsx';
import { departmentsApi, employeesApi, teamsApi } from '../organization/organization.service.js';
import { ProjectForm } from './ProjectsPage.jsx';
import { clientsApi, projectsApi } from './work.service.js';

export function ProjectsIndexPage() {
  const user = useSelector((state) => state.auth.user);
  const navigate = useNavigate();
  const canManage = user.role !== 'employee';
  const [projects, setProjects] = useState([]);
  const [references, setReferences] = useState({
    clients: [],
    employees: [],
    departments: [],
    teams: [],
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const projectData = await projectsApi.list({ search, limit: 100 });
      setProjects(projectData.projects);
      if (canManage) {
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
  }, [canManage, search]);

  useEffect(() => {
    const timer = window.setTimeout(load, 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function createProject(payload) {
    setBusy(true);
    try {
      const data = await projectsApi.create(payload);
      setCreateOpen(false);
      navigate(`/projects/${data.project._id}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Projects"
        description="Open a project workspace to review its overview, contribution logs, tasks, and delivery details."
        action={
          canManage ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" /> New project
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          className={`${inputClass} mt-0 pl-9`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search projects"
        />
      </div>
      {loading ? (
        <LoadingState />
      ) : projects.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <button
              key={project._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              onClick={() => navigate(`/projects/${project._id}`)}
            >
              <div className="flex justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-navy text-gold">
                  <Target className="size-5" />
                </span>
                <StatusBadge value={project.status} />
              </div>
              <p className="mt-4 text-xs font-bold text-gold-dark">{project.projectNumber}</p>
              <h2 className="text-lg font-black text-navy dark:text-white">{project.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {project.client?.name} · {project.serviceCategory}
              </p>
              <div className="mt-4 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gold"
                  style={{ width: `${project.progress}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>{project.progress}% complete</span>
                <span>
                  {project.deadline
                    ? new Date(project.deadline).toLocaleDateString()
                    : 'No deadline'}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No projects found"
          description="Create a project or adjust the search."
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create project"
        size="max-w-3xl"
      >
        <ProjectForm
          key={String(createOpen)}
          clients={references.clients}
          employees={references.employees}
          departments={references.departments}
          teams={references.teams}
          onSubmit={createProject}
          busy={busy}
          currentUser={user}
        />
      </Modal>
    </div>
  );
}
