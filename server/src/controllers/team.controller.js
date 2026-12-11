import {
  addTeamMembers,
  archiveTeam,
  createTeam,
  getTeam,
  listTeams,
  removeTeamMember,
  updateTeam,
} from '../services/team.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listTeamsController = asyncHandler(async (request, response) => {
  const teams = await listTeams(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: { teams } });
});

export const getTeamController = asyncHandler(async (request, response) => {
  const team = await getTeam(request.params.teamId, request.user);
  response.status(200).json({ success: true, data: { team } });
});

export const createTeamController = asyncHandler(async (request, response) => {
  const team = await createTeam(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { team } });
});

export const updateTeamController = asyncHandler(async (request, response) => {
  const team = await updateTeam(
    request.params.teamId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { team } });
});

export const archiveTeamController = asyncHandler(async (request, response) => {
  await archiveTeam(request.params.teamId, request.user, getRequestContext(request));
  response.status(200).json({ success: true, data: { message: 'Team archived successfully' } });
});

export const addTeamMembersController = asyncHandler(async (request, response) => {
  await addTeamMembers(
    request.params.teamId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response
    .status(200)
    .json({ success: true, data: { message: 'Team members added successfully' } });
});

export const removeTeamMemberController = asyncHandler(async (request, response) => {
  await removeTeamMember(
    request.params.teamId,
    request.params.employeeId,
    request.user,
    getRequestContext(request),
  );
  response
    .status(200)
    .json({ success: true, data: { message: 'Team member removed successfully' } });
});
