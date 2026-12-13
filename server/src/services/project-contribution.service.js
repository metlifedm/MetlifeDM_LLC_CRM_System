import mongoose from 'mongoose';
import { USER_ROLES } from '../constants/auth.constants.js';
import { ProjectContribution } from '../models/project-contribution.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { getProject } from './project-task.service.js';

const contributionPopulate = {
  path: 'contributor',
  select: 'firstName lastName employeeId role jobTitle',
};

export function contributionScope(user) {
  return user.role === USER_ROLES.EMPLOYEE ? { contributor: user._id } : {};
}

function pagination(query, total) {
  return {
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function listProjectContributions(projectId, query, user) {
  await getProject(projectId, user);
  const filters = [{ project: new mongoose.Types.ObjectId(projectId) }, contributionScope(user)];
  if (query.category) filters.push({ category: query.category });
  const filter = { $and: filters };
  const [contributions, total, totals] = await Promise.all([
    ProjectContribution.find(filter)
      .sort({ workDate: -1, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(contributionPopulate),
    ProjectContribution.countDocuments(filter),
    ProjectContribution.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalMinutes: { $sum: '$minutes' },
          contributors: { $addToSet: '$contributor' },
        },
      },
      {
        $project: {
          _id: 0,
          totalMinutes: 1,
          contributorCount: { $size: '$contributors' },
        },
      },
    ]),
  ]);
  return {
    contributions,
    summary: {
      count: total,
      totalMinutes: totals[0]?.totalMinutes ?? 0,
      contributorCount: totals[0]?.contributorCount ?? 0,
      visibility: user.role === USER_ROLES.EMPLOYEE ? 'self' : 'project',
    },
    pagination: pagination(query, total),
  };
}

export async function createProjectContribution(projectId, input, user, context) {
  await getProject(projectId, user);
  if (![USER_ROLES.EMPLOYEE, USER_ROLES.SUPERVISOR].includes(user.role))
    throw new AppError('Only employees and supervisors can log project contributions', {
      statusCode: 403,
      code: 'CONTRIBUTION_CREATE_DENIED',
    });
  // A user's local calendar date may be one day ahead of UTC. UTC+14 is the
  // furthest valid civil timezone, so this accepts "today" worldwide without
  // permitting a date beyond the current global calendar window.
  const latestCurrentDate = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (input.workDate > latestCurrentDate)
    throw new AppError('Contribution work date cannot be in the future', {
      statusCode: 422,
      code: 'FUTURE_CONTRIBUTION_DATE',
    });
  const contribution = await ProjectContribution.create({
    ...input,
    project: projectId,
    contributor: user._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'project.contribution.created',
    targetType: 'ProjectContribution',
    targetId: contribution._id,
    metadata: { project: projectId, workDate: input.workDate, minutes: input.minutes },
    ...context,
  });
  return contribution.populate(contributionPopulate);
}
