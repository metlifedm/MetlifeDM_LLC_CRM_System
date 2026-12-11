import { USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import { AuditLog } from '../models/audit-log.model.js';
import { RefreshSession } from '../models/refresh-session.model.js';
import { User } from '../models/user.model.js';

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

  return {
    scope: USER_ROLES.EMPLOYEE,
    generatedAt: now,
    metrics: {
      activeSessions,
      profileCompleteness: account.profileCompleteness,
      accountAgeDays: account.accountAgeDays,
      securityStatus: user.mustChangePassword ? 'action_required' : 'protected',
    },
    roleDistribution: [],
    account,
    recentActivity: await getRecentActivity(user._id),
  };
}
