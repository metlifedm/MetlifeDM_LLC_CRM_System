import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { inputClass } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
} from '../../components/OrganizationUI.jsx';
import { reportsApi, saveBlob } from './finance.service.js';

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

function dateBefore(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

function label(value) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ReportsPage() {
  const role = useSelector((state) => state.auth.user.role);
  const types =
    role === 'employee' ? ['projects', 'workforce'] : ['finance', 'sales', 'projects', 'workforce'];
  const [type, setType] = useState(types[0]);
  const [from, setFrom] = useState(dateBefore(30));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reportsApi.get(type, { from, to });
      setReport(data.report);
    } catch (caught) {
      setError(caught.message);
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [from, to, type]);
  useEffect(() => {
    const timeout = setTimeout(load, 0);
    return () => clearTimeout(timeout);
  }, [load]);
  const download = async (format) => {
    setBusy(true);
    try {
      const blob = await reportsApi.download(type, format, { from, to });
      saveBlob(blob, `${type}-${from}-${to}.${format}`);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };
  const chartData = report?.currencyBreakdown || report?.stageCounts || report?.statusCounts || [];
  const chartKey = report?.currencyBreakdown
    ? 'collected'
    : report?.stageCounts
      ? 'count'
      : 'count';
  const nameKey = report?.currencyBreakdown ? 'currency' : report?.stageCounts ? 'stage' : 'status';
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Decision intelligence"
        title="Reports"
        description="Generate access-scoped finance, sales, project, and workforce summaries for a controlled date range."
        action={
          <div className="flex gap-2">
            <button
              className={secondaryButton}
              disabled={busy || !report}
              onClick={() => download('csv')}
            >
              <FileSpreadsheet className="size-4" />
              CSV
            </button>
            <button
              className={secondaryButton}
              disabled={busy || !report}
              onClick={() => download('pdf')}
            >
              <Download className="size-4" />
              PDF
            </button>
          </div>
        }
      />
      <ErrorBanner message={error} />
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <label className="text-sm font-bold text-slate-600 dark:text-slate-300">
          Report
          <select
            className={inputClass}
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {types.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-bold text-slate-600 dark:text-slate-300">
          From
          <input
            className={inputClass}
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="text-sm font-bold text-slate-600 dark:text-slate-300">
          To
          <input
            className={inputClass}
            type="date"
            min={from}
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </section>
      {loading ? (
        <LoadingState />
      ) : !report ? (
        <EmptyState title="Report unavailable" description="Adjust the filters and try again." />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Object.entries(report.metrics).map(([key, value]) => (
              <article
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                key={key}
              >
                <p className="text-sm font-semibold text-slate-500">{label(key)}</p>
                <p className="mt-2 text-3xl font-black text-navy dark:text-white">{value}</p>
              </article>
            ))}
          </section>
          {chartData.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-5 flex items-center gap-2">
                <BarChart3 className="size-5 text-gold-dark" />
                <h2 className="font-black text-navy dark:text-white">{report.title}</h2>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey={nameKey} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey={chartKey} fill="#0b2948" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 p-5 dark:border-slate-800">
              <h2 className="font-black text-navy dark:text-white">Report detail</h2>
              <p className="mt-1 text-sm text-slate-500">
                {report.from} through {report.to}
              </p>
            </div>
            {!report.rows.length ? (
              <div className="p-6">
                <EmptyState
                  title="No matching records"
                  description="There is no activity in this period."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
                    <tr>
                      {Object.keys(report.rows[0]).map((key) => (
                        <th className="p-4" key={key}>
                          {label(key)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.slice(0, 100).map((row, index) => (
                      <tr className="border-t border-slate-100 dark:border-slate-800" key={index}>
                        {Object.keys(report.rows[0]).map((key) => (
                          <td className="whitespace-nowrap p-4" key={key}>
                            {String(row[key] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
