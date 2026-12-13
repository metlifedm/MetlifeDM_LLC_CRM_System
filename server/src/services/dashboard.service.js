import { USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import { AuditLog } from '../models/audit-log.model.js';
import { Project } from '../models/project.model.js';
import { RefreshSession } from '../models/refresh-session.model.js';
import { Task } from '../models/task.model.js';
import { User } from '../models/user.model.js';
import { projectScope, taskScope } from './work-access.service.js';

function buildAccountSummary(user, activeSessions) {
  const profileFields = [
    user.firstName,
    user.lastName,
    user.email,
    user.employeeId,
    user.department,
  ];
  const completedFields = profileFields.filter(Boolean).length;
  const createdAt = user.createdAt ? new Date(user.createdAt) : new Date();

  return {
    status: user.status,
    role: user.role,
    activeSessions,
    profileCompleteness: Math.round((completedFields / profileFields.length) * 100),
    accountAgeDays: Math.max(0, Math.floor((Date.now() - createdAt.getTime()) / 86_400_000)),
    lastLoginAt: user.lastLoginAt,
  };
}

function mapRoleCounts(counts) {
  const values = new Map(counts.map((item) => [item._id, item.count]));
  return Object.values(USER_ROLES).map((role) => ({ role, count: values.get(role) ?? 0 }));
}

async function getRecentActivity(actorFilter) {
  const query = actorFilter ? { actor: actorFilter } : {};
  const events = await AuditLog.find(query)
    .sort({ createdAt: -1 })
    .limit(8)
    .populate('actor', 'firstName lastName role')
    .lean();

  return events.map((event) => ({
    id: event._id.toString(),
    action: event.action,
    outcome: event.outcome,
    createdAt: event.createdAt,
    actor: event.actor
      ? {
          id: event.actor._id.toString(),
          name: `${event.actor.firstName} ${event.actor.lastName}`.trim(),
          role: event.actor.role,
        }
      : null,
  }));
}

async function getAssignedWork(user, now) {
  const openTaskStatuses = ['todo', 'in_progress', 'submitted', 'rejected', 'revision'];
  const dueSoonLimit = new Date(now.getTime() + 7 * 86_400_000);
  const projectsFilter = { $and: [projectScope(user), { archivedAt: null }] };
  const tasksFilter = { $and: [await taskScope(user), { archivedAt: null }] };
  const [projectCount, taskCount, dueSoon, projects, tasks] = await Promise.all([
    Project.countDocuments(projectsFilter),
    Task.countDocuments({ $and: [tasksFilter, { status: { $in: openTaskStatuses } }] }),
    Task.countDocuments({
      $and: [
        tasksFilter,
        { status: { $in: openTaskStatuses } },
        { deadline: { $gte: now, $lte: dueSoonLimit } },
      ],
    }),
    Project.find(projectsFilter)
      .sort({ deadline: 1, updatedAt: -1 })
      .limit(5)
      .select('projectNumber name status progress deadline client')
      .populate('client', 'name')
      .lean(),
    Task.find({ $and: [tasksFilter, { status: { $in: openTaskStatuses } }] })
      .sort({ deadline: 1, priority: -1, updatedAt: -1 })
      .limit(6)
      .select('taskNumber title status priority progress deadline project')
      .populate('project', 'name projectNumber')
      .lean(),
  ]);

  return {
    metrics: { assignedProjects: projectCount, openTasks: taskCount, dueSoon },
    projects: projects.map((project) => ({
      id: project._id,
      projectNumber: project.projectNumber,
      name: project.name,
      status: project.status,
      progress: project.progress,
      deadline: project.deadline,
      client: project.client?.name,
    })),
    tasks: tasks.map((task) => ({
      id: task._id,
      taskNumber: task.taskNumber,
      title: task.title,
      status: task.status,
      priority: task.priority,
      progress: task.progress,
      deadline: task.deadline,
      project: task.project?.name,
    })),
  };
}

export async function getDashboardSummary(user) {
  const now = new Date();
  const activeSessions = await RefreshSession.countDocuments({
    user: user._id,
    revokedAt: null,
    expiresAt: { $gt: now },
  });
  const account = buildAccountSummary(user, activeSessions);

  if (user.role === USER_ROLES.CEO) {
    const [totalUsers, activeUsers, roleCounts, companyActiveSessions, recentActivity] =
      await Promise.all([
        User.countDocuments({ archivedAt: null }),
        User.countDocuments({ status: USER_STATUSES.ACTIVE, archivedAt: null }),
        User.aggregate([
          { $match: { archivedAt: null } },
          { $group: { _id: '$role', count: { $sum: 1 } } },
        ]),
        RefreshSession.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
        getRecentActivity(),
      ]);

    return {
      scope: USER_ROLES.CEO,
      generatedAt: now,
      metrics: {
        totalUsers,
        activeUsers,
        supervisors: roleCounts.find((item) => item._id === USER_ROLES.SUPERVISOR)?.count ?? 0,
        employees: roleCounts.find((item) => item._id === USER_ROLES.EMPLOYEE)?.count ?? 0,
        activeSessions: companyActiveSessions,
      },
      roleDistribution: mapRoleCounts(roleCounts),
      account,
      recentActivity,
    };
  }

  if (user.role === USER_ROLES.SUPERVISOR) {
    const authorizedDepartments = user.authorizedDepartments ?? [];
    const teamFilter = {
      department: { $in: authorizedDepartments },
      archivedAt: null,
      _id: { $ne: user._id },
    };
    const [teamMembers, activeTeamMembers, roleCounts, teamIds] = await Promise.all([
      User.countDocuments(teamFilter),
      User.countDocuments({ ...teamFilter, status: USER_STATUSES.ACTIVE }),
      User.aggregate([{ $match: teamFilter }, { $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.find(teamFilter).distinct('_id'),
    ]);
    const recentActivity = await getRecentActivity({ $in: [user._id, ...teamIds] });

    return {
      scope: USER_ROLES.SUPERVISOR,
      generatedAt: now,
      metrics: {
        departmentsManaged: authorizedDepartments.length,
        teamMembers,
        activeTeamMembers,
        activeSessions,
      },
      roleDistribution: mapRoleCounts(roleCounts),
      account,
      recentActivity,
    };
  }

  const assignedWork = await getAssignedWork(user, now);
  return {
    scope: USER_ROLES.EMPLOYEE,
    generatedAt: now,
    metrics: {
      activeSessions,
      profileCompleteness: account.profileCompleteness,
      ...assignedWork.metrics,
    },
    roleDistribution: [],
    account,
    assignedWork: { projects: assignedWork.projects, tasks: assignedWork.tasks },
    recentActivity: await getRecentActivity(user._id),
  };
}
