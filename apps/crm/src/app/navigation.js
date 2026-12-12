import {
  BriefcaseBusiness,
  Building2,
  ContactRound,
  Gauge,
  Kanban,
  ListChecks,
  LockKeyhole,
  Network,
  UserRound,
  UsersRound,
} from 'lucide-react';

export const navigationItems = Object.freeze([
  {
    label: 'Dashboard',
    description: 'Overview and activity',
    path: '/',
    icon: Gauge,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Leads',
    description: 'Sales pipeline and follow-ups',
    path: '/leads',
    icon: Kanban,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Clients',
    description: 'Client accounts and contracts',
    path: '/clients',
    icon: ContactRound,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Projects',
    description: 'Client delivery and milestones',
    path: '/projects',
    icon: BriefcaseBusiness,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Tasks',
    description: 'Assignments and reviews',
    path: '/tasks',
    icon: ListChecks,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Employees',
    description: 'People and reporting profiles',
    path: '/employees',
    icon: UsersRound,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Departments',
    description: 'Departments and designations',
    path: '/departments',
    icon: Building2,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Teams',
    description: 'Teams and member allocation',
    path: '/teams',
    icon: Network,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'My profile',
    description: 'Account and company details',
    path: '/profile',
    icon: UserRound,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Security',
    description: 'Password and sessions',
    path: '/security',
    icon: LockKeyhole,
    roles: ['ceo', 'supervisor', 'employee'],
  },
]);

export function getNavigationForRole(role) {
  return navigationItems.filter((item) => item.roles.includes(role));
}

export function getRouteLabel(pathname) {
  if (pathname === '/change-password') return 'Change password';
  return navigationItems.find((item) => item.path === pathname)?.label ?? 'Dashboard';
}
