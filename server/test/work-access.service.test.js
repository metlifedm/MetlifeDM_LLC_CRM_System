import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../src/constants/auth.constants.js';
import { hasPermission } from '../src/services/permission.service.js';
import { projectTaskInternals } from '../src/services/project-task.service.js';
import {
  contributionScope,
  projectContributionInternals,
} from '../src/services/project-contribution.service.js';
import {
  createProjectContributionSchema,
  updateClientSchema,
  updateLeadSchema,
  updateProjectSchema,
  updateTaskSchema,
} from '../src/validation/work.schemas.js';
import {
  canManageScoped,
  clientScope,
  isProjectManager,
  leadScope,
  projectScope,
} from '../src/services/work-access.service.js';

test('CEO has company-wide work scopes and every Phase 5 permission', () => {
  const ceo = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.CEO };

  assert.deepEqual(leadScope(ceo), {});
  assert.deepEqual(clientScope(ceo), {});
  assert.deepEqual(projectScope(ceo), {});
  assert.equal(hasPermission(ceo, PERMISSIONS.LEADS_CONVERT), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.LEADS_ARCHIVE), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.CLIENTS_ARCHIVE), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.PROJECTS_CREATE), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.PROJECTS_ARCHIVE), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.TASKS_REVIEW), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.TASKS_ARCHIVE), true);
});

test('supervisor work scopes include their primary and authorized departments', () => {
  const primaryDepartment = new mongoose.Types.ObjectId();
  const authorizedDepartment = new mongoose.Types.ObjectId();
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    department: primaryDepartment,
    authorizedDepartments: [authorizedDepartment],
  };
  const expectedDepartments = [primaryDepartment.toString(), authorizedDepartment.toString()];

  assert.deepEqual(leadScope(supervisor).$or[1].department.$in, expectedDepartments);
  assert.deepEqual(clientScope(supervisor).$or[1].department.$in, expectedDepartments);
  assert.deepEqual(projectScope(supervisor).$or[2].department.$in, expectedDepartments);
  assert.equal(canManageScoped(supervisor, { department: primaryDepartment }, 'assignedTo'), true);
  assert.equal(hasPermission(supervisor, PERMISSIONS.LEADS_ARCHIVE), false);
  assert.equal(hasPermission(supervisor, PERMISSIONS.CLIENTS_ARCHIVE), false);
  assert.equal(hasPermission(supervisor, PERMISSIONS.PROJECTS_ARCHIVE), false);
  assert.equal(hasPermission(supervisor, PERMISSIONS.TASKS_ARCHIVE), false);
  assert.equal(
    canManageScoped(supervisor, { department: new mongoose.Types.ObjectId() }, 'assignedTo'),
    false,
  );
});

test('employee scopes include direct and team-assigned CRM work', () => {
  const team = new mongoose.Types.ObjectId();
  const employee = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.EMPLOYEE,
    teams: [team],
  };
  const anotherEmployee = new mongoose.Types.ObjectId();

  assert.deepEqual(leadScope(employee), { assignedTo: employee._id });
  assert.deepEqual(clientScope(employee), { accountManager: employee._id });
  assert.deepEqual(projectScope(employee), {
    $or: [
      { manager: employee._id },
      { members: employee._id },
      { team: { $in: [team.toString()] } },
    ],
  });
  assert.equal(canManageScoped(employee, { assignedTo: employee._id }, 'assignedTo'), true);
  assert.equal(canManageScoped(employee, { assignedTo: anotherEmployee }, 'assignedTo'), false);
  assert.equal(isProjectManager(employee, { manager: employee._id }), true);
  assert.equal(hasPermission(employee, PERMISSIONS.CLIENTS_UPDATE_ASSIGNED), false);
  assert.equal(hasPermission(employee, PERMISSIONS.TASKS_UPDATE_ASSIGNED), true);
  assert.equal(hasPermission(employee, PERMISSIONS.TASKS_REVIEW), false);
  assert.equal(hasPermission(employee, PERMISSIONS.TASKS_ARCHIVE), false);
  assert.deepEqual(contributionScope(employee), { contributor: employee._id });
});

test('management can review project-wide contributions while entries have strict contracts', () => {
  const id = new mongoose.Types.ObjectId().toString();
  const supervisor = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.SUPERVISOR };
  const ceo = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.CEO };

  assert.deepEqual(contributionScope(supervisor), {});
  assert.deepEqual(contributionScope(ceo), {});
  assert.equal(projectContributionInternals.durationLabel(90), '1h 30m');
  const valid = createProjectContributionSchema.safeParse({
    params: { projectId: id },
    body: {
      workDate: '2026-12-13',
      minutes: '90',
      category: 'development',
      summary: 'Completed project contribution ledger',
      details: 'Added scoped API access and the project UI.',
    },
  });
  assert.equal(valid.success, true);
  assert.equal(valid.data.body.minutes, 90);
  assert.equal(
    createProjectContributionSchema.safeParse({
      params: { projectId: id },
      body: { workDate: '2026-02-30', minutes: 0, summary: 'x' },
    }).success,
    false,
  );
});

test('explicit permission denials override role permissions', () => {
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    permissionOverrides: { denials: [PERMISSIONS.LEADS_CONVERT] },
  };

  assert.equal(hasPermission(supervisor, PERMISSIONS.LEADS_CONVERT), false);
});

test('task workflow only permits defined submission and review transitions', () => {
  assert.equal(projectTaskInternals.canTransitionTask('todo', 'in_progress'), true);
  assert.equal(projectTaskInternals.canTransitionTask('todo', 'approved'), false);
  assert.equal(projectTaskInternals.canTransitionTask('in_progress', 'submitted'), true);
  assert.equal(projectTaskInternals.canTransitionTask('submitted', 'approved'), true);
  assert.equal(projectTaskInternals.canTransitionTask('submitted', 'revision'), true);
  assert.equal(projectTaskInternals.canTransitionTask('approved', 'in_progress'), false);
  assert.equal(projectTaskInternals.canTransitionTask('unknown', 'approved'), false);
});

test('CEO task assignment retains employees and automatically adds the supervisor once', () => {
  const employee = new mongoose.Types.ObjectId();
  const supervisor = new mongoose.Types.ObjectId();
  assert.deepEqual(projectTaskInternals.mergeTaskAssignees([employee, supervisor], supervisor), [
    employee.toString(),
    supervisor.toString(),
  ]);
});

test('CEO edit contracts can explicitly clear optional assignments and dates', () => {
  const id = new mongoose.Types.ObjectId().toString();
  assert.equal(
    updateLeadSchema.safeParse({ params: { leadId: id }, body: { assignedTo: null } }).success,
    true,
  );
  assert.equal(
    updateClientSchema.safeParse({ params: { clientId: id }, body: { department: null } }).success,
    true,
  );
  const clearedProjectDeadline = updateProjectSchema.safeParse({
    params: { projectId: id },
    body: { deadline: null },
  });
  assert.equal(clearedProjectDeadline.success, true);
  assert.equal(clearedProjectDeadline.data.body.deadline, null);
  assert.equal(
    updateTaskSchema.safeParse({ params: { taskId: id }, body: { reviewer: null } }).success,
    true,
  );
});
