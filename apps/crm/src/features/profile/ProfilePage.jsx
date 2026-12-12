import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Clock3,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ErrorBanner, PageHeader } from '../../components/OrganizationUI.jsx';
import { employeesApi } from '../organization/organization.service.js';

function textValue(value, fallback = 'Not provided') {
  if (value && typeof value === 'object') return value.name || value.title || fallback;
  return value || fallback;
}

function formatDate(value, includeTime = false) {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    ...(includeTime ? { timeStyle: 'short' } : {}),
  }).format(date);
}

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="flex min-h-24 items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-navy shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-gold dark:ring-slate-700">
        <Icon className="size-4.5" aria-hidden="true" />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 break-words text-sm font-bold text-slate-800 dark:text-white">{value}</p>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const user = useSelector((state) => state.auth.user);
  const [profile, setProfile] = useState(user);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    employeesApi
      .get(user.id)
      .then((data) => {
        if (active) setProfile({ ...user, ...data.employee });
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const initials = `${profile.firstName?.[0] || ''}${profile.lastName?.[0] || ''}`.toUpperCase();
  const managerName = profile.manager
    ? `${profile.manager.firstName || ''} ${profile.manager.lastName || ''}`.trim() ||
      profile.manager.fullName
    : null;
  const roleLabel = (profile.jobTitle || profile.role || 'Employee').replaceAll('_', ' ');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="My profile"
        description="Your identity, contact information, and current organization assignment."
        action={
          <Link
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-navy shadow-sm transition hover:border-gold/60 hover:bg-gold/5 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            to="/security"
          >
            <ShieldCheck className="size-4" /> Security settings
          </Link>
        }
      />
      <ErrorBanner message={error} />

      <div className="grid items-start gap-6 xl:grid-cols-[21rem_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="relative h-32 overflow-hidden bg-navy">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(212,175,55,0.35),transparent_42%)]" />
            <div className="absolute -bottom-16 -left-12 size-40 rounded-full border border-white/10" />
          </div>
          <div className="px-6 pb-6 text-center">
            <div className="relative mx-auto -mt-14 size-28 overflow-hidden rounded-3xl border-4 border-white bg-gold shadow-xl dark:border-slate-900">
              {profile.avatar?.url ? (
                <img
                  className="size-full object-cover"
                  src={profile.avatar.url}
                  alt={`${profile.fullName || 'Employee'} profile`}
                />
              ) : (
                <span className="grid size-full place-items-center text-3xl font-black text-navy">
                  {initials || 'MD'}
                </span>
              )}
            </div>
            <h2 className="mt-4 break-words text-xl font-black text-navy dark:text-white">
              {profile.fullName || `${profile.firstName || ''} ${profile.lastName || ''}`.trim()}
            </h2>
            <p className="mt-1 text-sm font-semibold capitalize text-slate-500 dark:text-slate-400">
              {roleLabel}
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold capitalize text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <BadgeCheck className="size-3.5" /> {profile.status || 'Active'}
            </span>
          </div>
          <div className="space-y-3 border-t border-slate-100 px-6 py-5 text-sm dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-3 text-slate-600 dark:text-slate-300">
              <Mail className="size-4 shrink-0 text-slate-400" />
              <span className="truncate" title={profile.email}>
                {textValue(profile.email)}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-3 text-slate-600 dark:text-slate-300">
              <Phone className="size-4 shrink-0 text-slate-400" />
              <span className="truncate">{textValue(profile.phone)}</span>
            </div>
            <div className="flex min-w-0 items-center gap-3 text-slate-600 dark:text-slate-300">
              <MapPin className="size-4 shrink-0 text-slate-400" />
              <span className="truncate">{textValue(profile.workLocation)}</span>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold-dark">
                  Employment
                </p>
                <h2 className="mt-1 text-lg font-black text-navy dark:text-white">
                  Organization details
                </h2>
              </div>
              <BriefcaseBusiness className="size-5 text-slate-300 dark:text-slate-600" />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              <Detail icon={UserRound} label="Employee ID" value={textValue(profile.employeeId)} />
              <Detail
                icon={Building2}
                label="Department"
                value={textValue(profile.department, 'Not assigned')}
              />
              <Detail
                icon={BadgeCheck}
                label="Designation"
                value={textValue(profile.designation || profile.jobTitle, 'Not assigned')}
              />
              <Detail
                icon={UsersRound}
                label="Reporting manager"
                value={textValue(managerName, 'Not assigned')}
              />
              <Detail
                icon={CalendarDays}
                label="Joining date"
                value={formatDate(profile.joiningDate)}
              />
              <Detail
                icon={BriefcaseBusiness}
                label="Employment status"
                value={textValue(profile.employmentStatus || profile.employmentType)}
              />
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold-dark">
                Expertise
              </p>
              <h2 className="mt-1 text-lg font-black text-navy dark:text-white">Skills</h2>
              {profile.skills?.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  No skills have been added to this profile yet.
                </p>
              )}
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <Clock3 className="size-5 text-gold-dark" />
              <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Last sign in
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-white">
                {formatDate(profile.lastLoginAt, true)}
              </p>
              <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Organization assignments can only be changed by an authorized manager.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
