import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import { NOTIFICATION_TYPES } from '../constants/communication.constants.js';
import { Client } from '../models/client.model.js';
import { Project } from '../models/project.model.js';
import { Task } from '../models/task.model.js';
import { Team } from '../models/team.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { assignedDepartmentIds, idOf } from './organization-access.service.js';
import { hasPermission } from './permission.service.js';
import { nextSequence } from './sequence.service.js';
import { createNotifications } from './notification.service.js';
import { isProjectManager, projectScope, taskScope } from './work-access.service.js';

const projectPopulate = [
  { path: 'client', select: 'clientNumber name companyName status' },
  { path: 'manager', select: 'firstName lastName employeeId email' },
  { path: 'department', select: 'name code' },
  { path: 'team', select: 'name code' },
  { path: 'members', select: 'firstName lastName employeeId jobTitle' },
];
const taskPopulate = [
  { path: 'project', select: 'projectNumber name status manager department members' },
  { path: 'assignedTo', select: 'firstName lastName employeeId jobTitle' },
  { path: 'reviewer', select: 'firstName lastName employeeId' },
  { path: 'comments.author', select: 'firstName lastName' },
  { path: 'activities.actor', select: 'firstName lastName' },
];
function regex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
function pagination(query, total) {
  return {
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

async function validateProjectRefs(input, user) {
  if (
    input.client &&
    !(await Client.exists({
      $and: [
        { _id: input.client, archivedAt: null },
        user.role === USER_ROLES.CEO
          ? {}
          : {
              $or: [
                { accountManager: user._id },
                { department: { $in: assignedDepartmentIds(user) } },
              ],
            },
      ],
    }))
  )
    throw new AppError('Client is not available in your scope', {
      statusCode: 422,
      code: 'INVALID_CLIENT',
    });
  if (input.manager && !(await User.exists({ _id: input.manager, archivedAt: null })))
    throw new AppError('Project manager was not found', {
      statusCode: 422,
      code: 'MANAGER_NOT_FOUND',
    });
  if (input.team && !(await Team.exists({ _id: input.team, archivedAt: null })))
    throw new AppError('Team was not found', { statusCode: 422, code: 'TEAM_NOT_FOUND' });
  if (input.members?.length) {
    const count = await User.countDocuments({ _id: { $in: input.members }, archivedAt: null });
    if (count !== new Set(input.members).size)
      throw new AppError('One or more project members were not found', {
        statusCode: 422,
        code: 'INVALID_PROJECT_MEMBERS',
      });
  }
}

async function projectParticipantIds(project) {
  const participants = new Set([idOf(project.manager), ...(project.members ?? []).map(idOf)]);
  if (project.team) {
    const [teamMembers, team] = await Promise.all([
      User.find({
        $or: [{ teams: idOf(project.team) }, { primaryTeam: idOf(project.team) }],
        archivedAt: null,
      }).distinct('_id'),
      Team.findById(idOf(project.team)).select('supervisor').lean(),
    ]);
    teamMembers.map(idOf).forEach((id) => participants.add(id));
    if (team?.supervisor) participants.add(idOf(team.supervisor));
  }
  if (project.department) {
    const departmentSupervisors = await User.find({
      role: USER_ROLES.SUPERVISOR,
      status: USER_STATUSES.ACTIVE,
      archivedAt: null,
      $or: [
        { department: idOf(project.department) },
        { authorizedDepartments: idOf(project.department) },
      ],
    }).distinct('_id');
    departmentSupervisors.map(idOf).forEach((id) => participants.add(id));
  }
  participants.delete(undefined);
  return participants;
}

function mergeTaskAssignees(assignedTo = [], supervisor) {
  return [...new Set([...assignedTo.map(idOf), idOf(supervisor)].filter(Boolean))];
}

async function resolveProjectSupervisor(project, preferredReviewer) {
  const team = project.team
    ? await Team.findById(idOf(project.team)).select('supervisor').lean()
    : null;
  const orderedCandidates = [
    preferredReviewer,
    project.manager,
    team?.supervisor,
    ...(project.members ?? []),
  ]
    .map(idOf)
    .filter(Boolean);
  if (orderedCandidates.length) {
    const supervisors = await User.find({
      _id: { $in: orderedCandidates },
      role: USER_ROLES.SUPERVISOR,
      status: USER_STATUSES.ACTIVE,
      archivedAt: null,
    })
      .select('_id')
      .lean();
    const supervisorIds = new Set(supervisors.map((supervisor) => idOf(supervisor)));
    const selected = orderedCandidates.find((candidate) => supervisorIds.has(candidate));
    if (selected) return selected;
  }
  if (!project.department) return undefined;
  const departmentSupervisor = await User.findOne({
    role: USER_ROLES.SUPERVISOR,
    status: USER_STATUSES.ACTIVE,
    archivedAt: null,
    $or: [
      { department: idOf(project.department) },
      { authorizedDepartments: idOf(project.department) },
    ],
  })
    .select('_id')
    .lean();
  return idOf(departmentSupervisor);
}

async function applyCeoTaskSupervisor(input, project, user) {
  if (user.role !== USER_ROLES.CEO) return input;
  const supervisor = await resolveProjectSupervisor(project, input.reviewer);
  if (!supervisor) return input;
  return {
    ...input,
    assignedTo: mergeTaskAssignees(input.assignedTo, supervisor),
    reviewer: input.reviewer || supervisor,
  };
}

export async function listProjects(query, user) {
  const filters = [projectScope(user), { archivedAt: null }];
  if (query.search) {
    const r = regex(query.search);
    filters.push({ $or: [{ name: r }, { projectNumber: r }, { serviceCategory: r }] });
  }
  if (query.status) filters.push({ status: query.status });
  if (query.client) filters.push({ client: query.client });
  if (query.manager) filters.push({ manager: query.manager });
  const filter = { $and: filters };
  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort({ deadline: 1, updatedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(projectPopulate),
    Project.countDocuments(filter),
  ]);
  return { projects, pagination: pagination(query, total) };
}

export async function getProject(id, user) {
  const project = await Project.findOne({
    $and: [{ _id: id, archivedAt: null }, projectScope(user)],
  }).populate(projectPopulate);
  if (!project)
    throw new AppError('Project was not found', { statusCode: 404, code: 'PROJECT_NOT_FOUND' });
  return project;
}

export async function createProject(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.PROJECTS_CREATE))
    throw new AppError('You cannot create projects', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  await validateProjectRefs(input, user);
  const project = await Project.create({
    ...input,
    projectNumber: await nextSequence('project', 'PRJ'),
    createdBy: user._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'project.created',
    targetType: 'Project',
    targetId: project._id,
    ...context,
  });
  const projectRecipients = [...(await projectParticipantIds(project))].filter(
    (recipient) => recipient && recipient !== idOf(user),
  );
  if (projectRecipients.length)
    await createNotifications({
      recipients: projectRecipients,
      type: NOTIFICATION_TYPES.PROJECT,
      title: `New project: ${project.name}`,
      body: `${project.projectNumber} has been assigned to you.`,
      link: `/projects/${project._id}`,
      entityType: 'Project',
      entityId: project._id,
    });
  return project.populate(projectPopulate);
}

export async function updateProject(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.PROJECTS_UPDATE_ASSIGNED))
    throw new AppError('You cannot update projects', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const project = await Project.findOne({ _id: id, archivedAt: null });
  if (!project)
    throw new AppError('Project was not found', { statusCode: 404, code: 'PROJECT_NOT_FOUND' });
  if (
    !isProjectManager(user, project) &&
    !(
      user.role === USER_ROLES.SUPERVISOR &&
      assignedDepartmentIds(user).includes(idOf(project.department))
    )
  )
    throw new AppError('You cannot update this project', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  await validateProjectRefs(input, user);
  if (input.status === 'completed' && ![USER_ROLES.CEO, USER_ROLES.SUPERVISOR].includes(user.role))
    throw new AppError('Only management can approve project completion', {
      statusCode: 403,
      code: 'PROJECT_APPROVAL_DENIED',
    });
  Object.assign(project, input);
  if (input.status === 'completed') {
    project.progress = 100;
    project.completedAt = new Date();
    project.completedApprovedBy = user._id;
  }
  await project.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'project.updated',
    targetType: 'Project',
    targetId: project._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  const projectRecipients = [...(await projectParticipantIds(project))].filter(
    (recipient) => recipient && recipient !== idOf(user),
  );
  if (projectRecipients.length)
    await createNotifications({
      recipients: projectRecipients,
      type: NOTIFICATION_TYPES.PROJECT,
      title: `Project updated: ${project.name}`,
      body: `Updated fields: ${Object.keys(input).join(', ')}`,
      link: `/projects/${project._id}`,
      entityType: 'Project',
      entityId: project._id,
    });
  return project.populate(projectPopulate);
}

export async function archiveProject(id, user, context) {
  if (!hasPermission(user, PERMISSIONS.PROJECTS_ARCHIVE))
    throw new AppError('You cannot archive projects', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const session = await mongoose.startSession();
  let project;
  let archivedTasks = 0;
  try {
    await session.withTransaction(async () => {
      project = await Project.findOne({ _id: id, archivedAt: null }).session(session);
      if (!project)
        throw new AppError('Project was not found', {
          statusCode: 404,
          code: 'PROJECT_NOT_FOUND',
        });
      const archivedAt = new Date();
      project.archivedAt = archivedAt;
      project.status = 'cancelled';
      await project.save({ session });
      const taskResult = await Task.updateMany(
        { project: project._id, archivedAt: null },
        { $set: { archivedAt } },
        { session },
      );
      archivedTasks = taskResult.modifiedCount;
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'project.archived',
    targetType: 'Project',
    targetId: project._id,
    metadata: { archivedTasks },
    ...context,
  });
}

export async function addMilestone(projectId, input, user) {
  const project = await Project.findOne({ _id: projectId, archivedAt: null });
  if (!project || !isProjectManager(user, project))
    throw new AppError('Project is unavailable or cannot be managed', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  project.milestones.push(input);
  await project.save();
  return project.populate(projectPopulate);
}

export async function updateMilestone(projectId, milestoneId, input, user) {
  const project = await Project.findOne({ _id: projectId, archivedAt: null });
  if (!project || !isProjectManager(user, project))
    throw new AppError('Project is unavailable or cannot be managed', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  const milestone = project.milestones.id(milestoneId);
  if (!milestone)
    throw new AppError('Milestone was not found', { statusCode: 404, code: 'MILESTONE_NOT_FOUND' });
  Object.assign(milestone, input);
  if (input.status === 'completed') milestone.completedAt = new Date();
  await project.save();
  return project.populate(projectPopulate);
}

async function findTask(id, user) {
  const task = await Task.findOne({ $and: [{ _id: id, archivedAt: null }, await taskScope(user)] });
  if (!task) throw new AppError('Task was not found', { statusCode: 404, code: 'TASK_NOT_FOUND' });
  return task;
}

function canManageTask(user, task, project) {
  return (
    user.role === USER_ROLES.CEO ||
    idOf(task.createdBy) === idOf(user) ||
    idOf(project.manager) === idOf(user) ||
    (user.role === USER_ROLES.SUPERVISOR &&
      (user.authorizedDepartments ?? []).map(idOf).includes(idOf(task.department)))
  );
}

async function validateTaskRefs(input, user, fallbackProject, fallbackAssignees = []) {
  const project = input.project ? await getProject(input.project, user) : fallbackProject;
  if (!project || project.archivedAt)
    throw new AppError('The selected project is not available', {
      statusCode: 422,
      code: 'INVALID_TASK_PROJECT',
    });
  const members = await projectParticipantIds(project);
  const assignees = input.assignedTo ?? fallbackAssignees;
  if (assignees.some((id) => !members.has(idOf(id))))
    throw new AppError('Tasks can only be assigned to project members', {
      statusCode: 422,
      code: 'INVALID_TASK_ASSIGNEE',
    });
  if (
    input.reviewer &&
    !(await User.exists({
      _id: input.reviewer,
      archivedAt: null,
      role: { $in: [USER_ROLES.CEO, USER_ROLES.SUPERVISOR] },
    }))
  )
    throw new AppError('Task reviewer must be a CEO or supervisor', {
      statusCode: 422,
      code: 'INVALID_TASK_REVIEWER',
    });
  return project;
}

export async function listTasks(query, user) {
  const filters = [await taskScope(user), { archivedAt: null }];
  if (query.search) {
    const r = regex(query.search);
    filters.push({ $or: [{ title: r }, { taskNumber: r }] });
  }
  if (query.status) filters.push({ status: query.status });
  if (query.priority) filters.push({ priority: query.priority });
  if (query.project) filters.push({ project: query.project });
  if (query.assignedTo) filters.push({ assignedTo: query.assignedTo });
  const filter = { $and: filters };
  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort({ deadline: 1, priority: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(taskPopulate),
    Task.countDocuments(filter),
  ]);
  return { tasks, pagination: pagination(query, total) };
}

export async function getTask(id, user) {
  const task = await findTask(id, user);
  return task.populate(taskPopulate);
}

export async function createTask(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.TASKS_CREATE))
    throw new AppError('You cannot create tasks', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const project = await validateTaskRefs(input, user);
  const taskInput = await applyCeoTaskSupervisor(input, project, user);
  await validateTaskRefs(taskInput, user, project);
  if (
    !isProjectManager(user, project) &&
    user.role !== USER_ROLES.CEO &&
    user.role !== USER_ROLES.SUPERVISOR
  )
    throw new AppError('You cannot create tasks for this project', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  const task = await Task.create({
    ...taskInput,
    taskNumber: await nextSequence('task', 'TSK'),
    department: project.department?._id ?? project.department,
    createdBy: user._id,
    activities: [{ action: 'task.created', actor: user._id }],
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'task.created',
    targetType: 'Task',
    targetId: task._id,
    ...context,
  });
  await createNotifications({
    recipients: [...taskInput.assignedTo, taskInput.reviewer]
      .filter(Boolean)
      .filter((recipient) => idOf(recipient) !== idOf(user)),
    type: NOTIFICATION_TYPES.TASK,
    title: `New task: ${task.title}`,
    body: `You were assigned ${task.taskNumber}`,
    link: '/tasks',
    entityType: 'Task',
    entityId: task._id,
  });
  return task.populate(taskPopulate);
}

export async function updateTask(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.TASKS_UPDATE_ASSIGNED))
    throw new AppError('You cannot update tasks', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const task = await findTask(id, user);
  const project = await Project.findById(task.project);
  const manager = canManageTask(user, task, project);
  const assigned = task.assignedTo.map(idOf).includes(idOf(user));
  if (!manager && !assigned)
    throw new AppError('You cannot update this task', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  let allowed = manager
    ? Object.fromEntries(Object.entries(input).filter(([key]) => key !== 'status'))
    : Object.fromEntries(
        Object.entries(input).filter(([key]) =>
          ['progress', 'checklist', 'description'].includes(key),
        ),
      );
  if (!Object.keys(allowed).length)
    throw new AppError('No permitted fields were provided', {
      statusCode: 403,
      code: 'FIELD_UPDATE_DENIED',
    });
  let targetProject = await validateTaskRefs(allowed, user, project, task.assignedTo);
  if (user.role === USER_ROLES.CEO) {
    allowed = await applyCeoTaskSupervisor(
      {
        ...allowed,
        assignedTo: allowed.assignedTo ?? task.assignedTo,
        reviewer: allowed.reviewer ?? task.reviewer,
      },
      targetProject,
      user,
    );
    targetProject = await validateTaskRefs(allowed, user, targetProject, task.assignedTo);
  }
  Object.assign(task, allowed);
  task.department = targetProject.department?._id ?? targetProject.department;
  task.activities.push({
    action: 'task.updated',
    actor: user._id,
    details: { fields: Object.keys(allowed) },
  });
  await task.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'task.updated',
    targetType: 'Task',
    targetId: task._id,
    metadata: { fields: Object.keys(allowed) },
    ...context,
  });
  return task.populate(taskPopulate);
}

export async function archiveTask(id, user, context) {
  if (!hasPermission(user, PERMISSIONS.TASKS_ARCHIVE))
    throw new AppError('You cannot archive tasks', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const task = await Task.findOne({ _id: id, archivedAt: null });
  if (!task) throw new AppError('Task was not found', { statusCode: 404, code: 'TASK_NOT_FOUND' });
  task.archivedAt = new Date();
  task.activities.push({ action: 'task.archived', actor: user._id });
  await task.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'task.archived',
    targetType: 'Task',
    targetId: task._id,
    ...context,
  });
}

const transitionMap = {
  todo: ['in_progress'],
  in_progress: ['submitted'],
  submitted: ['approved', 'rejected', 'revision'],
  rejected: ['in_progress'],
  revision: ['in_progress'],
  approved: [],
};

function canTransitionTask(from, to) {
  return (transitionMap[from] ?? []).includes(to);
}
export async function transitionTask(id, status, note, user, context) {
  const task = await findTask(id, user);
  const project = await Project.findById(task.project);
  if (!canTransitionTask(task.status, status))
    throw new AppError(`Task cannot move from ${task.status} to ${status}`, {
      statusCode: 409,
      code: 'INVALID_TASK_TRANSITION',
    });
  const assigned = task.assignedTo.map(idOf).includes(idOf(user));
  const reviewer = idOf(task.reviewer) === idOf(user) || canManageTask(user, task, project);
  if (status === 'submitted' || status === 'in_progress') {
    if (!assigned && !canManageTask(user, task, project))
      throw new AppError('Only an assignee can perform this transition', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
  } else if (!reviewer || !hasPermission(user, PERMISSIONS.TASKS_REVIEW))
    throw new AppError('Only the authorized reviewer can review this task', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  task.status = status;
  if (status === 'submitted') task.submittedAt = new Date();
  if (['approved', 'rejected', 'revision'].includes(status)) task.reviewedAt = new Date();
  if (status === 'approved') task.progress = 100;
  task.activities.push({
    action: `task.${status}`,
    actor: user._id,
    details: note ? { note } : undefined,
  });
  if (note) task.comments.push({ content: note, author: user._id });
  await task.save();
  await recordAuditEvent({
    actor: user._id,
    action: `task.${status}`,
    targetType: 'Task',
    targetId: task._id,
    ...context,
  });
  await createNotifications({
    recipients: [...task.assignedTo, task.reviewer, project.manager]
      .filter(Boolean)
      .filter((recipient) => idOf(recipient) !== idOf(user)),
    type: NOTIFICATION_TYPES.TASK,
    title: `Task ${status.replaceAll('_', ' ')}`,
    body: `${task.taskNumber}: ${task.title}`,
    link: '/tasks',
    entityType: 'Task',
    entityId: task._id,
  });
  return task.populate(taskPopulate);
}

export async function addTaskComment(id, content, user) {
  const task = await findTask(id, user);
  task.comments.push({ content, author: user._id });
  await task.save();
  return task.populate(taskPopulate);
}
export async function addTaskTime(id, input, user) {
  const task = await findTask(id, user);
  if (!task.assignedTo.map(idOf).includes(idOf(user)) && user.role !== USER_ROLES.CEO)
    throw new AppError('Only task assignees can log time', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  task.timeEntries.push({ ...input, user: user._id });
  task.activities.push({
    action: 'task.time_logged',
    actor: user._id,
    details: { minutes: input.minutes },
  });
  await task.save();
  return task.populate(taskPopulate);
}

export const projectTaskInternals = { canTransitionTask, mergeTaskAssignees };
