import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../src/constants/auth.constants.js';
import { canReadUser, hasPermission } from '../src/services/permission.service.js';

test('CEO role receives global permissions', () => {
  const ceo = { role: USER_ROLES.CEO };
  assert.equal(hasPermission(ceo, PERMISSIONS.USERS_CREATE), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.ROLES_MANAGE), true);
});

test('explicit denials take precedence over role and explicit grants', () => {
  const ceo = {
    role: USER_ROLES.CEO,
    permissionOverrides: {
      grants: [PERMISSIONS.USERS_CREATE],
      denials: [PERMISSIONS.USERS_CREATE],
    },
  };
  assert.equal(hasPermission(ceo, PERMISSIONS.USERS_CREATE), false);
});

test('employees may read themselves but not other employees', () => {
  const employeeId = new mongoose.Types.ObjectId();
  const employee = { _id: employeeId, role: USER_ROLES.EMPLOYEE };

  assert.equal(canReadUser(employee, { _id: employeeId }), true);
  assert.equal(canReadUser(employee, { _id: new mongoose.Types.ObjectId() }), false);
  assert.equal(hasPermission(employee, PERMISSIONS.DASHBOARD_VIEW), true);
  assert.equal(hasPermission(employee, PERMISSIONS.USERS_CREATE), false);
});

test('supervisors are restricted to authorized departments', () => {
  const allowedDepartment = new mongoose.Types.ObjectId();
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    authorizedDepartments: [allowedDepartment],
  };

  assert.equal(
    canReadUser(supervisor, {
      _id: new mongoose.Types.ObjectId(),
      department: allowedDepartment,
    }),
    true,
  );
  assert.equal(
    canReadUser(supervisor, {
      _id: new mongoose.Types.ObjectId(),
      department: new mongoose.Types.ObjectId(),
    }),
    false,
  );
});
