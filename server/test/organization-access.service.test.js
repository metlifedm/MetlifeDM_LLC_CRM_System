import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { USER_ROLES } from '../src/constants/auth.constants.js';
import {
  canManageTeam,
  canUpdateEmployee,
  departmentScopeFilter,
  employeeScopeFilter,
  teamScopeFilter,
} from '../src/services/organization-access.service.js';

test('CEO organization scopes are company-wide', () => {
  const ceo = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.CEO };
  assert.deepEqual(employeeScopeFilter(ceo), {});
  assert.deepEqual(departmentScopeFilter(ceo), {});
  assert.deepEqual(teamScopeFilter(ceo), {});
  assert.equal(canUpdateEmployee(ceo, { _id: new mongoose.Types.ObjectId() }), 'any');
});

test('supervisor employee scope is restricted to assigned departments', () => {
  const department = new mongoose.Types.ObjectId();
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    authorizedDepartments: [department],
  };
  const filter = employeeScopeFilter(supervisor);
  assert.deepEqual(filter.department.$in, [department.toString()]);
  assert.equal(
    canUpdateEmployee(supervisor, {
      _id: new mongoose.Types.ObjectId(),
      department,
    }),
    'department',
  );
  assert.equal(
    canUpdateEmployee(supervisor, {
      _id: new mongoose.Types.ObjectId(),
      department: new mongoose.Types.ObjectId(),
    }),
    false,
  );
});

test('employees can update themselves and only see allocated teams', () => {
  const employeeId = new mongoose.Types.ObjectId();
  const teamId = new mongoose.Types.ObjectId();
  const employee = { _id: employeeId, role: USER_ROLES.EMPLOYEE, teams: [teamId] };

  assert.equal(canUpdateEmployee(employee, { _id: employeeId }), 'self');
  assert.equal(canUpdateEmployee(employee, { _id: new mongoose.Types.ObjectId() }), false);
  assert.deepEqual(teamScopeFilter(employee), { _id: { $in: [teamId] } });
});

test('supervisors can manage teams only in their assigned scope', () => {
  const department = new mongoose.Types.ObjectId();
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    authorizedDepartments: [department],
  };
  assert.equal(canManageTeam(supervisor, { department }), true);
  assert.equal(canManageTeam(supervisor, { department: new mongoose.Types.ObjectId() }), false);
});
