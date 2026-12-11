import { BadgeCheck, Building2, CalendarDays, Mail, UserRound, UsersRound } from 'lucide-react';
import { useSelector } from 'react-redux';

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-navy dark:bg-slate-800 dark:text-gold">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 truncate text-sm font-bold capitalize text-slate-800 dark:text-white">
          {value || 'Not assigned'}
        </p>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const user = useSelector((state) => state.auth.user);
  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase();

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold text-gold-dark">Account</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-navy dark:text-white">
          My profile
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Your current identity and company assignment details.
        </p>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="h-28 bg-navy">
          <div className="h-full bg-[radial-gradient(circle_at_80%_0%,rgba(212,175,55,0.25),transparent_35%)]" />
        </div>
        <div className="px-6 pb-7 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end">
            <span className="grid size-24 place-items-center rounded-3xl border-4 border-white bg-gold text-2xl font-black text-navy shadow-lg dark:border-slate-900">
              {initials}
            </span>
            <div className="pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-black text-navy dark:text-white">{user.fullName}</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold capitalize text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <BadgeCheck className="size-3.5" />
                  {user.status}
                </span>
              </div>
              <p className="mt-1 text-sm font-medium capitalize text-slate-500">{user.role}</p>
            </div>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Detail icon={Mail} label="Work email" value={user.email} />
            <Detail icon={UserRound} label="Employee ID" value={user.employeeId} />
            <Detail icon={Building2} label="Department" value={user.department} />
            <Detail icon={UsersRound} label="Reporting manager" value={user.manager} />
            <Detail
              icon={CalendarDays}
              label="Account created"
              value={
                user.createdAt
                  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(
                      new Date(user.createdAt),
                    )
                  : undefined
              }
            />
            <Detail icon={BadgeCheck} label="Account role" value={user.role} />
          </div>
        </div>
      </section>
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Employee profile editing and organization assignments will be enabled with the HR module in
        Phase 4.
      </p>
    </div>
  );
}
