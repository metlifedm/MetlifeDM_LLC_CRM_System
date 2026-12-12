import { Banknote, Download, FilePlus2, Plus, ReceiptText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/OrganizationUI.jsx';
import { employeesApi } from '../organization/organization.service.js';
import { clientsApi, projectsApi } from '../work/work.service.js';
import { financeApi, saveBlob } from './finance.service.js';

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 dark:bg-gold-dark dark:text-navy';
const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

function money(value, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value || 0);
}

function InvoiceForm({ clients, projects, busy, onSubmit }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    client: '',
    project: '',
    issueDate: today,
    dueDate: today,
    currency: 'USD',
    taxRate: 0,
    discountAmount: 0,
    notes: '',
    lineItems: [{ description: '', quantity: 1, unitPrice: '' }],
  });
  const changeLine = (index, key, value) =>
    setForm({
      ...form,
      lineItems: form.lineItems.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [key]: value } : line,
      ),
    });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          ...form,
          project: form.project || undefined,
          taxRate: Number(form.taxRate),
          discountAmount: Number(form.discountAmount),
          notes: form.notes || undefined,
          lineItems: form.lineItems.map((line) => ({
            ...line,
            quantity: Number(line.quantity),
            unitPrice: Number(line.unitPrice),
          })),
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client">
          <select
            className={inputClass}
            required
            value={form.client}
            onChange={(event) => setForm({ ...form, client: event.target.value, project: '' })}
          >
            <option value="">Select client</option>
            {clients.map((client) => (
              <option key={client._id} value={client._id}>
                {client.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Project">
          <select
            className={inputClass}
            value={form.project}
            onChange={(event) => setForm({ ...form, project: event.target.value })}
          >
            <option value="">No project</option>
            {projects
              .filter(
                (project) =>
                  !form.client || (project.client?._id || project.client) === form.client,
              )
              .map((project) => (
                <option key={project._id} value={project._id}>
                  {project.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Issue date">
          <input
            className={inputClass}
            type="date"
            required
            value={form.issueDate}
            onChange={(event) => setForm({ ...form, issueDate: event.target.value })}
          />
        </Field>
        <Field label="Due date">
          <input
            className={inputClass}
            type="date"
            required
            min={form.issueDate}
            value={form.dueDate}
            onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
          />
        </Field>
        <Field label="Currency">
          <input
            className={inputClass}
            maxLength="3"
            required
            value={form.currency}
            onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Tax rate (%)">
          <input
            className={inputClass}
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={form.taxRate}
            onChange={(event) => setForm({ ...form, taxRate: event.target.value })}
          />
        </Field>
      </div>
      <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
        <div className="flex items-center justify-between">
          <p className="font-bold text-navy dark:text-white">Line items</p>
          <button
            className={secondaryButton}
            type="button"
            onClick={() =>
              setForm({
                ...form,
                lineItems: [...form.lineItems, { description: '', quantity: 1, unitPrice: '' }],
              })
            }
          >
            <Plus className="size-4" />
            Add
          </button>
        </div>
        {form.lineItems.map((line, index) => (
          <div className="grid gap-2 sm:grid-cols-[1fr_110px_140px_auto]" key={index}>
            <input
              aria-label="Description"
              className={inputClass}
              placeholder="Service description"
              required
              value={line.description}
              onChange={(event) => changeLine(index, 'description', event.target.value)}
            />
            <input
              aria-label="Quantity"
              className={inputClass}
              type="number"
              min="0.01"
              step="0.01"
              required
              value={line.quantity}
              onChange={(event) => changeLine(index, 'quantity', event.target.value)}
            />
            <input
              aria-label="Unit price"
              className={inputClass}
              type="number"
              min="0"
              step="0.01"
              required
              value={line.unitPrice}
              onChange={(event) => changeLine(index, 'unitPrice', event.target.value)}
            />
            <button
              className="mt-2 px-2 text-sm font-bold text-red-600 disabled:opacity-30"
              type="button"
              disabled={form.lineItems.length === 1}
              onClick={() =>
                setForm({
                  ...form,
                  lineItems: form.lineItems.filter((_, itemIndex) => itemIndex !== index),
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Discount">
          <input
            className={inputClass}
            type="number"
            min="0"
            step="0.01"
            value={form.discountAmount}
            onChange={(event) => setForm({ ...form, discountAmount: event.target.value })}
          />
        </Field>
        <Field label="Internal notes">
          <input
            className={inputClass}
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
        </Field>
      </div>
      <button className={`${buttonClass} w-full`} disabled={busy}>
        {busy ? 'Saving…' : 'Create draft invoice'}
      </button>
    </form>
  );
}

function ExpenseForm({ busy, onSubmit }) {
  const [form, setForm] = useState({
    merchant: '',
    category: 'software',
    expenseDate: new Date().toISOString().slice(0, 10),
    amount: '',
    currency: 'USD',
    description: '',
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ ...form, amount: Number(form.amount) });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Merchant">
          <input
            className={inputClass}
            required
            value={form.merchant}
            onChange={(event) => setForm({ ...form, merchant: event.target.value })}
          />
        </Field>
        <Field label="Category">
          <select
            className={inputClass}
            value={form.category}
            onChange={(event) => setForm({ ...form, category: event.target.value })}
          >
            {[
              'software',
              'advertising',
              'travel',
              'office',
              'contractor',
              'utilities',
              'training',
              'other',
            ].map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </Field>
        <Field label="Expense date">
          <input
            className={inputClass}
            type="date"
            required
            value={form.expenseDate}
            onChange={(event) => setForm({ ...form, expenseDate: event.target.value })}
          />
        </Field>
        <Field label="Amount">
          <input
            className={inputClass}
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.amount}
            onChange={(event) => setForm({ ...form, amount: event.target.value })}
          />
        </Field>
        <Field label="Currency">
          <input
            className={inputClass}
            maxLength="3"
            required
            value={form.currency}
            onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })}
          />
        </Field>
      </div>
      <Field label="Business purpose">
        <textarea
          className={`${inputClass} min-h-24`}
          minLength="3"
          required
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
      </Field>
      <button className={`${buttonClass} w-full`} disabled={busy}>
        {busy ? 'Submitting…' : 'Submit expense'}
      </button>
    </form>
  );
}

function PayrollForm({ employees, busy, onSubmit }) {
  const [form, setForm] = useState({
    employee: '',
    period: new Date().toISOString().slice(0, 7),
    currency: 'USD',
    baseSalary: '',
    notes: '',
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          ...form,
          baseSalary: Number(form.baseSalary),
          allowances: [],
          deductions: [],
          notes: form.notes || undefined,
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Employee">
          <select
            className={inputClass}
            required
            value={form.employee}
            onChange={(event) => setForm({ ...form, employee: event.target.value })}
          >
            <option value="">Select employee</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pay period">
          <input
            className={inputClass}
            type="month"
            required
            value={form.period}
            onChange={(event) => setForm({ ...form, period: event.target.value })}
          />
        </Field>
        <Field label="Base salary">
          <input
            className={inputClass}
            type="number"
            min="0"
            step="0.01"
            required
            value={form.baseSalary}
            onChange={(event) => setForm({ ...form, baseSalary: event.target.value })}
          />
        </Field>
        <Field label="Currency">
          <input
            className={inputClass}
            maxLength="3"
            required
            value={form.currency}
            onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })}
          />
        </Field>
      </div>
      <Field label="Notes">
        <textarea
          className={`${inputClass} min-h-20`}
          value={form.notes}
          onChange={(event) => setForm({ ...form, notes: event.target.value })}
        />
      </Field>
      <button className={`${buttonClass} w-full`} disabled={busy}>
        {busy ? 'Saving…' : 'Create payroll draft'}
      </button>
    </form>
  );
}

export function FinancePage() {
  const user = useSelector((state) => state.auth.user);
  const management = user.role !== 'employee';
  const [tab, setTab] = useState(management ? 'invoices' : 'expenses');
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [modal, setModal] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [expenseData, payrollData, invoiceData, clientData, projectData, employeeData] =
        await Promise.all([
          financeApi.expenses({ limit: 100 }),
          financeApi.payroll({ limit: 100 }),
          management ? financeApi.invoices({ limit: 100 }) : Promise.resolve({ invoices: [] }),
          management ? clientsApi.list({ limit: 100 }) : Promise.resolve({ clients: [] }),
          management ? projectsApi.list({ limit: 100 }) : Promise.resolve({ projects: [] }),
          user.role === 'ceo'
            ? employeesApi.list({ limit: 100 })
            : Promise.resolve({ employees: [] }),
        ]);
      setExpenses(expenseData.expenses);
      setPayroll(payrollData.records);
      setInvoices(invoiceData.invoices);
      setClients(clientData.clients);
      setProjects(projectData.projects);
      setEmployees(employeeData.employees);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setLoading(false);
    }
  }, [management, user.role]);
  useEffect(() => {
    const timeout = setTimeout(load, 0);
    return () => clearTimeout(timeout);
  }, [load]);
  const perform = async (action, close = true) => {
    setBusy(true);
    setError('');
    try {
      await action();
      if (close) setModal('');
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };
  const download = async (action, name) => {
    setBusy(true);
    try {
      saveBlob(await action(), name);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };
  const tabs = [
    ...(management ? ['invoices'] : []),
    'expenses',
    ...(user.role !== 'supervisor' ? ['payroll'] : []),
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Business operations"
        title="Finance"
        description="Control billing, expense approvals, payment records, and confidential payroll from one role-aware workspace."
      />
      <ErrorBanner message={error} />
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            className={`rounded-xl px-4 py-2 text-sm font-bold capitalize ${tab === item ? 'bg-navy text-white dark:bg-gold dark:text-navy' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}
            key={item}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {loading ? (
        <LoadingState />
      ) : (
        <>
          {tab === 'invoices' && (
            <section className="space-y-4">
              <div className="flex justify-end">
                <button className={buttonClass} onClick={() => setModal('invoice')}>
                  <FilePlus2 className="size-4" />
                  New invoice
                </button>
              </div>
              {!invoices.length ? (
                <EmptyState
                  title="No invoices yet"
                  description="Create the first draft invoice for a client."
                />
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
                      <tr>
                        <th className="p-4">Invoice</th>
                        <th className="p-4">Client</th>
                        <th className="p-4">Due</th>
                        <th className="p-4">Total</th>
                        <th className="p-4">Balance</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((invoice) => (
                        <tr
                          className="border-t border-slate-100 dark:border-slate-800"
                          key={invoice._id}
                        >
                          <td className="p-4 font-bold text-navy dark:text-white">
                            {invoice.invoiceNumber}
                          </td>
                          <td className="p-4">{invoice.client?.name}</td>
                          <td className="p-4">{new Date(invoice.dueDate).toLocaleDateString()}</td>
                          <td className="p-4">{money(invoice.total, invoice.currency)}</td>
                          <td className="p-4">{money(invoice.balance, invoice.currency)}</td>
                          <td className="p-4">
                            <StatusBadge value={invoice.status} />
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap gap-2">
                              {invoice.status === 'draft' && (
                                <button
                                  className={secondaryButton}
                                  disabled={busy}
                                  onClick={() =>
                                    perform(() => financeApi.issueInvoice(invoice._id), false)
                                  }
                                >
                                  Issue
                                </button>
                              )}
                              {!['draft', 'paid', 'void'].includes(invoice.status) && (
                                <button
                                  className={secondaryButton}
                                  disabled={busy}
                                  onClick={() => {
                                    const amount = window.prompt(
                                      `Payment amount (${invoice.currency})`,
                                      String(invoice.balance),
                                    );
                                    if (amount)
                                      perform(
                                        () =>
                                          financeApi.recordPayment(invoice._id, {
                                            amount: Number(amount),
                                            paidAt: new Date().toISOString(),
                                            method: 'bank_transfer',
                                          }),
                                        false,
                                      );
                                  }}
                                >
                                  Record payment
                                </button>
                              )}
                              <button
                                aria-label="Download invoice"
                                className={secondaryButton}
                                disabled={busy}
                                onClick={() =>
                                  download(
                                    () => financeApi.invoicePdf(invoice._id),
                                    `${invoice.invoiceNumber}.pdf`,
                                  )
                                }
                              >
                                <Download className="size-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {tab === 'expenses' && (
            <section className="space-y-4">
              <div className="flex justify-end">
                <button className={buttonClass} onClick={() => setModal('expense')}>
                  <ReceiptText className="size-4" />
                  Submit expense
                </button>
              </div>
              {!expenses.length ? (
                <EmptyState
                  title="No expenses"
                  description="Submitted business expenses will appear here."
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {expenses.map((expense) => (
                    <article
                      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                      key={expense._id}
                    >
                      <div className="flex justify-between gap-4">
                        <div>
                          <p className="font-black text-navy dark:text-white">{expense.merchant}</p>
                          <p className="mt-1 text-sm text-slate-500">
                            {expense.expenseNumber} · {expense.category}
                          </p>
                        </div>
                        <StatusBadge value={expense.status} />
                      </div>
                      <p className="mt-4 text-2xl font-black text-navy dark:text-white">
                        {money(expense.amount, expense.currency)}
                      </p>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                        {expense.description}
                      </p>
                      {management && expense.status === 'pending' && (
                        <div className="mt-4 flex gap-2">
                          <button
                            className={secondaryButton}
                            onClick={() =>
                              perform(
                                () =>
                                  financeApi.reviewExpense(expense._id, { decision: 'approved' }),
                                false,
                              )
                            }
                          >
                            Approve
                          </button>
                          <button
                            className={`${secondaryButton} text-red-600`}
                            onClick={() =>
                              perform(
                                () =>
                                  financeApi.reviewExpense(expense._id, {
                                    decision: 'rejected',
                                    note: 'Rejected by reviewer',
                                  }),
                                false,
                              )
                            }
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {user.role === 'ceo' && expense.status === 'approved' && (
                        <button
                          className={`${secondaryButton} mt-4`}
                          onClick={() =>
                            perform(
                              () =>
                                financeApi.reviewExpense(expense._id, { decision: 'reimbursed' }),
                              false,
                            )
                          }
                        >
                          Mark reimbursed
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
          {tab === 'payroll' && (
            <section className="space-y-4">
              {user.role === 'ceo' && (
                <div className="flex justify-end">
                  <button className={buttonClass} onClick={() => setModal('payroll')}>
                    <Banknote className="size-4" />
                    New payroll
                  </button>
                </div>
              )}
              {!payroll.length ? (
                <EmptyState
                  title="No payroll records"
                  description={
                    user.role === 'employee'
                      ? 'Approved payroll and payslips will appear here.'
                      : 'Create payroll records for a pay period.'
                  }
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {payroll.map((record) => (
                    <article
                      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                      key={record._id}
                    >
                      <div className="flex justify-between">
                        <div>
                          <p className="font-black text-navy dark:text-white">
                            {record.employee
                              ? `${record.employee.firstName} ${record.employee.lastName}`
                              : 'Payroll'}
                          </p>
                          <p className="text-sm text-slate-500">
                            {record.payrollNumber} · {record.period}
                          </p>
                        </div>
                        <StatusBadge value={record.status} />
                      </div>
                      <p className="mt-4 text-2xl font-black text-navy dark:text-white">
                        {money(record.netPay, record.currency)}
                      </p>
                      <div className="mt-4 flex gap-2">
                        {user.role === 'ceo' && record.status === 'draft' && (
                          <button
                            className={secondaryButton}
                            onClick={() =>
                              perform(() => financeApi.updatePayroll(record._id, 'approved'), false)
                            }
                          >
                            Approve
                          </button>
                        )}
                        {user.role === 'ceo' && record.status === 'approved' && (
                          <button
                            className={secondaryButton}
                            onClick={() =>
                              perform(() => financeApi.updatePayroll(record._id, 'paid'), false)
                            }
                          >
                            Mark paid
                          </button>
                        )}
                        <button
                          className={secondaryButton}
                          onClick={() =>
                            download(
                              () => financeApi.payslipPdf(record._id),
                              `${record.payrollNumber}.pdf`,
                            )
                          }
                        >
                          <Download className="size-4" />
                          Payslip
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
      <Modal
        open={modal === 'invoice'}
        onClose={() => setModal('')}
        title="Create invoice"
        description="Totals and balance are calculated securely by the server."
        size="max-w-4xl"
      >
        <InvoiceForm
          clients={clients}
          projects={projects}
          busy={busy}
          onSubmit={(body) => perform(() => financeApi.createInvoice(body))}
        />
      </Modal>
      <Modal
        open={modal === 'expense'}
        onClose={() => setModal('')}
        title="Submit expense"
        description="A manager in your department will review this request."
      >
        <ExpenseForm
          busy={busy}
          onSubmit={(body) => perform(() => financeApi.createExpense(body))}
        />
      </Modal>
      <Modal
        open={modal === 'payroll'}
        onClose={() => setModal('')}
        title="Create payroll draft"
        description="Payroll data is restricted to the CEO and the relevant employee."
      >
        <PayrollForm
          employees={employees}
          busy={busy}
          onSubmit={(body) => perform(() => financeApi.createPayroll(body))}
        />
      </Modal>
    </div>
  );
}
