import { Inbox, LoaderCircle } from 'lucide-react';

export function PageHeader({ eyebrow, title, description, action }) {
  return (
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-sm font-semibold text-gold-dark">{eyebrow}</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-navy dark:text-white">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      {action}
    </section>
  );
}

export function EmptyState({ title, description }) {
  return (
    <div className="grid min-h-60 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
      <div>
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
          <Inbox className="size-5" />
        </span>
        <p className="mt-4 font-bold text-slate-800 dark:text-white">{title}</p>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="grid min-h-60 place-items-center">
      <span className="flex items-center gap-2 text-sm font-semibold text-slate-500">
        <LoaderCircle className="size-5 animate-spin text-gold-dark" />
        Loading company data…
      </span>
    </div>
  );
}

export function ErrorBanner({ message }) {
  return message ? (
    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
      {message}
    </div>
  ) : null;
}

export function StatusBadge({ value = 'active' }) {
  const good = ['active', 'protected'].includes(value);
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${good ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'}`}
    >
      {value.replaceAll('_', ' ')}
    </span>
  );
}
