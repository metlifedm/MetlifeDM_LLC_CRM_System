import { clientEnv } from '../config/env.js';

export function App() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-900">
      <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
        <div className="h-2 bg-gold" />
        <div className="p-8 sm:p-12">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.25em] text-gold-dark">
            MetlifeDM LLC
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-navy sm:text-5xl">
            CRM foundation is ready.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
            {clientEnv.appName} is configured with React, Redux Toolkit, React Router, Tailwind CSS,
            and the API development proxy. Authentication and business modules will be added in the
            next phases.
          </p>
          <div className="mt-8 inline-flex items-center gap-3 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">
            <span className="size-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Phase 1 · Application initialized
          </div>
        </div>
      </section>
    </main>
  );
}
