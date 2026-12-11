import { Gauge, LockKeyhole, UserRound } from 'lucide-react';

export const navigationItems = Object.freeze([
  {
    label: 'Dashboard',
    description: 'Overview and activity',
    path: '/',
    icon: Gauge,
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
