import { BadgeCheck, Building2, CalendarDays, Mail, UserRound, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { employeesApi } from '../organization/organization.service.js';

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
  const [profile, setProfile] = useState(user);

  useEffect(() => {
    let active = true;
    employeesApi
      .get(user.id)
      .then((data) => {
        if (active) setProfile(data.employee);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user.id]);

  const initials = `${profile.firstName?.[0] || ''}${profile.lastName?.[0] || ''}`.toUpperCase();
  const managerName = profile.manager
    ? `${profile.manager.firstName} ${profile.manager.lastName}`
    : undefined;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold text-gold-dark">Account</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-navy dark:text-white">
          My profile
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Your current identity, organization assignment, and contact details.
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
                <h2 className="text-2xl font-black text-navy dark:text-white">
                  {profile.fullName}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold capitalize text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <BadgeCheck className="size-3.5" />
                  {profile.status}
                </span>
              </div>
              <p className="mt-1 text-sm font-medium capitalize text-slate-500">
                {profile.jobTitle || profile.role}
              </p>
            </div>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Detail icon={Mail} label="Work email" value={profile.email} />
            <Detail icon={UserRound} label="Employee ID" value={profile.employeeId} />
            <Detail icon={Building2} label="Department" value={profile.department?.name} />
            <Detail icon={UsersRound} label="Reporting manager" value={managerName} />
            <Detail
              icon={CalendarDays}
              label="Joining date"
              value={
                profile.joiningDate
                  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(
                      new Date(profile.joiningDate),
                    )
                  : undefined
              }
            />
            <Detail icon={BadgeCheck} label="Employment status" value={profile.employmentStatus} />
          </div>
          {profile.skills?.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Skills</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Update your permitted contact information and skills from the Employees page. Organization
        assignments remain restricted by role.
      </p>
    </div>
  );
}
