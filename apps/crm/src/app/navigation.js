import {
  BriefcaseBusiness,
  Bell,
  Building2,
  CalendarCheck2,
  CalendarDays,
  ContactRound,
  FileBarChart,
  Files,
  Gauge,
  Kanban,
  ListChecks,
  LockKeyhole,
  HeartHandshake,
  Megaphone,
  MessageCircle,
  ReceiptText,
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
    label: 'Attendance',
    description: 'Check-ins and working hours',
    path: '/attendance',
    icon: CalendarCheck2,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Leave',
    description: 'Requests and approvals',
    path: '/leave',
    icon: CalendarDays,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'HR operations',
    description: 'Schedules and leave policies',
    path: '/hr',
    icon: HeartHandshake,
    roles: ['ceo', 'supervisor'],
  },
  {
    label: 'Messages',
    description: 'Direct and group conversations',
    path: '/messages',
    icon: MessageCircle,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Announcements',
    description: 'Company and team notices',
    path: '/announcements',
    icon: Megaphone,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Notifications',
    description: 'Alerts and delivery settings',
    path: '/notifications',
    icon: Bell,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Finance',
    description: 'Invoices, expenses, and payroll',
    path: '/finance',
    icon: ReceiptText,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Documents',
    description: 'Secure company document vault',
    path: '/documents',
    icon: Files,
    roles: ['ceo', 'supervisor', 'employee'],
  },
  {
    label: 'Reports',
    description: 'Business performance exports',
    path: '/reports',
    icon: FileBarChart,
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
  if (pathname.startsWith('/projects/')) return 'Project workspace';
  return navigationItems.find((item) => item.path === pathname)?.label ?? 'Dashboard';
}

export function getNotificationSectionForPath(pathname) {
  const cleanPath = pathname.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
  if (cleanPath === '/change-password') return 'security';
  if (cleanPath === '/notifications') return 'system';
  const item = navigationItems.find(
    ({ path }) => path === cleanPath || (path !== '/' && cleanPath.startsWith(`${path}/`)),
  );
  if (!item) return undefined;
  return item.path === '/' ? 'dashboard' : item.path.slice(1);
}
