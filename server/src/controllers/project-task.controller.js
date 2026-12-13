import {
  addMilestone,
  addTaskComment,
  addTaskTime,
  archiveProject,
  archiveTask,
  createProject,
  createTask,
  getProject,
  getTask,
  listProjects,
  listTasks,
  transitionTask,
  updateMilestone,
  updateProject,
  updateTask,
} from '../services/project-task.service.js';
import {
  createProjectContribution,
  listProjectContributions,
} from '../services/project-contribution.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listProjectsController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: await listProjects(req.validatedQuery, req.user) }),
);
export const getProjectController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: { project: await getProject(req.params.projectId, req.user) } }),
);
export const createProjectController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { project: await createProject(req.body, req.user, getRequestContext(req)) },
  }),
);
export const updateProjectController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: {
      project: await updateProject(
        req.params.projectId,
        req.body,
        req.user,
        getRequestContext(req),
      ),
    },
  }),
);
export const archiveProjectController = asyncHandler(async (req, res) => {
  await archiveProject(req.params.projectId, req.user, getRequestContext(req));
  res.status(204).send();
});
export const addMilestoneController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { project: await addMilestone(req.params.projectId, req.body, req.user) },
  }),
);
export const updateMilestoneController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: {
      project: await updateMilestone(
        req.params.projectId,
        req.params.milestoneId,
        req.body,
        req.user,
      ),
    },
  }),
);
export const listProjectContributionsController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: await listProjectContributions(req.params.projectId, req.validatedQuery, req.user),
  }),
);
export const createProjectContributionController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: {
      contribution: await createProjectContribution(
        req.params.projectId,
        req.body,
        req.user,
        getRequestContext(req),
      ),
    },
  }),
);
export const listTasksController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: await listTasks(req.validatedQuery, req.user) }),
);
export const getTaskController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: { task: await getTask(req.params.taskId, req.user) } }),
);
export const createTaskController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { task: await createTask(req.body, req.user, getRequestContext(req)) },
  }),
);
export const updateTaskController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: { task: await updateTask(req.params.taskId, req.body, req.user, getRequestContext(req)) },
  }),
);
export const archiveTaskController = asyncHandler(async (req, res) => {
  await archiveTask(req.params.taskId, req.user, getRequestContext(req));
  res.status(204).send();
});
export const transitionTaskController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: {
      task: await transitionTask(
        req.params.taskId,
        req.body.status,
        req.body.note,
        req.user,
        getRequestContext(req),
      ),
    },
  }),
);
export const addTaskCommentController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { task: await addTaskComment(req.params.taskId, req.body.content, req.user) },
  }),
);
export const addTaskTimeController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { task: await addTaskTime(req.params.taskId, req.body, req.user) },
  }),
);
