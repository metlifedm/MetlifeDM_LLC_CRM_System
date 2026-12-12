import { Component } from 'react';

export class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, information) {
    console.error('CRM interface error', error, information);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center dark:bg-slate-950">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-50 text-xl font-black text-red-600 dark:bg-red-950/40 dark:text-red-300">
            !
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">
            Interface recovery
          </p>
          <h1 className="mt-2 text-2xl font-black text-navy dark:text-white">
            This page could not be displayed
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Your data has not been changed. Reload the workspace to restore the latest application
            state.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              className="rounded-xl bg-navy px-5 py-3 text-sm font-bold text-white"
              type="button"
              onClick={() => window.location.reload()}
            >
              Reload workspace
            </button>
            <a
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-navy dark:border-slate-700 dark:text-white"
              href="/"
            >
              Return to dashboard
            </a>
          </div>
        </section>
      </main>
    );
  }
}
