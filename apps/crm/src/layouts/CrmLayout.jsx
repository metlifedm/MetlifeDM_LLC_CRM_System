import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  getNavigationForRole,
  getNotificationSectionForPath,
  getRouteLabel,
} from '../app/navigation.js';
import { logoutUser } from '../features/auth/auth.slice.js';
import { NotificationCenter } from '../features/communication/NotificationCenter.jsx';
import { useNotifications } from '../features/communication/notification-context.js';

function initials(user) {
  return `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || 'MD';
}

function SidebarContent({ collapsed, navigation, onNavigate, onToggle }) {
  const { unreadBySection } = useNotifications();
  return (
    <>
      <div
        className={`flex h-20 items-center border-b border-white/10 ${collapsed ? 'justify-center px-3' : 'px-6'}`}
      >
        <Link className="flex min-w-0 items-center gap-3" to="/" onClick={onNavigate}>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold font-black text-navy shadow-lg shadow-black/20">
            M
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-[0.18em] text-white">
                METLIFEDM
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.22em] text-gold">
                Business CRM
              </span>
            </span>
          )}
        </Link>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-6" aria-label="Primary navigation">
        {!collapsed && (
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
            Workspace
          </p>
        )}
        {navigation.map((item) => {
          const Icon = item.icon;
          const section = getNotificationSectionForPath(item.path);
          const notificationCount = unreadBySection[section] || 0;
          return (
            <NavLink
              key={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `group relative flex min-h-11 items-center rounded-xl py-2.5 text-sm font-semibold transition ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } ${
                  isActive
                    ? 'bg-white/10 text-white shadow-inner shadow-white/5'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`
              }
              to={item.path}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`size-5 shrink-0 ${isActive ? 'text-gold' : 'text-slate-500 group-hover:text-gold'}`}
                    strokeWidth={1.8}
                  />
                  {!collapsed && <span>{item.label}</span>}
                  {notificationCount > 0 && (
                    <span
                      className={`grid min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[10px] font-black leading-5 text-white shadow-sm shadow-red-950/30 ${
                        collapsed ? 'absolute right-0.5 top-0.5' : 'ml-auto'
                      }`}
                      aria-label={`${notificationCount} unread ${item.label} notifications`}
                    >
                      {notificationCount > 99 ? '99+' : notificationCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          className="hidden w-full items-center justify-center rounded-xl p-2.5 text-slate-400 transition hover:bg-white/5 hover:text-white lg:flex"
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="size-5" />
          ) : (
            <>
              <ChevronLeft className="size-5" />
              <span className="ml-2 text-xs font-semibold">Collapse menu</span>
            </>
          )}
        </button>
      </div>
    </>
  );
}

function RouteSearch({ navigation }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const results = query.trim()
    ? navigation.filter((item) =>
        `${item.label} ${item.description}`.toLowerCase().includes(query.toLowerCase()),
      )
    : navigation;

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  function selectRoute(path) {
    navigate(path);
    setQuery('');
    setOpen(false);
  }

  return (
    <div className="relative hidden w-full max-w-md md:block">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-12 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-gold/70 focus:bg-white focus:ring-4 focus:ring-gold/10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        placeholder="Search pages"
        aria-label="Search pages"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 dark:border-slate-600 dark:bg-slate-700">
        /
      </kbd>
      {open && (
        <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
          {results.length ? (
            results.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700"
                  type="button"
                  onMouseDown={() => selectRoute(item.path)}
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-slate-100 text-navy dark:bg-slate-700 dark:text-gold">
                    <Icon className="size-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-800 dark:text-white">
                      {item.label}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <p className="px-3 py-5 text-center text-sm text-slate-500">No matching pages</p>
          )}
        </div>
      )}
    </div>
  );
}

function Topbar({ navigation, onOpenMenu, theme, onThemeToggle }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const user = useSelector((state) => state.auth.user);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    function closeProfile(event) {
      if (event.key === 'Escape') setProfileOpen(false);
      if (event.type === 'pointerdown' && !profileRef.current?.contains(event.target))
        setProfileOpen(false);
    }
    document.addEventListener('pointerdown', closeProfile);
    document.addEventListener('keydown', closeProfile);
    return () => {
      document.removeEventListener('pointerdown', closeProfile);
      document.removeEventListener('keydown', closeProfile);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
      <button
        className="grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>
      <div className="min-w-0 md:w-56">
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
          MetlifeDM / Workspace
        </p>
        <p className="truncate text-sm font-bold text-navy dark:text-white">
          {getRouteLabel(location.pathname)}
        </p>
      </div>
      <RouteSearch navigation={navigation} />
      <div className="ml-auto flex items-center gap-2">
        <NotificationCenter />
        <button
          className="grid size-10 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          type="button"
          onClick={onThemeToggle}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>
        <div ref={profileRef} className="relative">
          <button
            className="flex items-center gap-2 rounded-xl p-1.5 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
            type="button"
            onClick={() => setProfileOpen((value) => !value)}
            aria-expanded={profileOpen}
          >
            <span className="grid size-9 place-items-center rounded-xl bg-navy text-xs font-extrabold text-gold">
              {initials(user)}
            </span>
            <span className="hidden max-w-36 sm:block">
              <span className="block truncate text-sm font-bold text-slate-800 dark:text-white">
                {user.fullName}
              </span>
              <span className="block truncate text-[11px] capitalize text-slate-500 dark:text-slate-400">
                {user.role}
              </span>
            </span>
            <ChevronDown className="hidden size-4 text-slate-400 sm:block" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-14 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
              <div className="border-b border-slate-100 px-3 py-3 dark:border-slate-700">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {user.fullName}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
              </div>
              <Link
                className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
                to="/profile"
                onClick={() => setProfileOpen(false)}
              >
                <UserRound className="size-4" />
                My profile
              </Link>
              <Link
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
                to="/security"
                onClick={() => setProfileOpen(false)}
              >
                <ShieldCheck className="size-4" />
                Security settings
              </Link>
              <button
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                type="button"
                onClick={() => dispatch(logoutUser())}
              >
                <LogOut className="size-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function CrmLayout() {
  const user = useSelector((state) => state.auth.user);
  const navigation = getNavigationForRole(user.role);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('crm-sidebar') === 'collapsed',
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState(
    () =>
      localStorage.getItem('crm-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('crm-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function closeOnEscape(event) {
      if (event.key === 'Escape') setMobileOpen(false);
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileOpen]);

  function toggleSidebar() {
    setCollapsed((value) => {
      localStorage.setItem('crm-sidebar', value ? 'expanded' : 'collapsed');
      return !value;
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
        href="#main-content"
      >
        Skip to content
      </a>
      <div className="flex min-h-screen">
        <aside
          className={`sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden bg-navy transition-[width] duration-300 lg:flex ${collapsed ? 'w-[76px]' : 'w-64 xl:w-[17rem]'}`}
        >
          <SidebarContent collapsed={collapsed} navigation={navigation} onToggle={toggleSidebar} />
        </aside>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            />
            <aside className="relative flex h-full w-[min(20rem,88vw)] flex-col bg-navy shadow-2xl">
              <button
                className="absolute right-3 top-5 z-10 grid size-9 place-items-center rounded-lg text-slate-300 hover:bg-white/10"
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="size-5" />
              </button>
              <SidebarContent
                collapsed={false}
                navigation={navigation}
                onNavigate={() => setMobileOpen(false)}
              />
            </aside>
          </div>
        )}
        <div className="min-w-0 flex-1 overflow-x-hidden">
          <Topbar
            navigation={navigation}
            onOpenMenu={() => setMobileOpen(true)}
            theme={theme}
            onThemeToggle={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
          />
          <main id="main-content" className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
