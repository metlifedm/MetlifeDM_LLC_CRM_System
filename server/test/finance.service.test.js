import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../src/constants/auth.constants.js';
import { NOTIFICATION_TYPES } from '../src/constants/communication.constants.js';
import { documentInternals } from '../src/services/document.service.js';
import {
  expenseScope,
  invoiceScope,
  payrollScope,
  reportEmployeeScope,
} from '../src/services/finance-access.service.js';
import { financeInternals } from '../src/services/finance.service.js';
import {
  createInvoicePdf,
  createPayslipPdf,
  createReportPdf,
} from '../src/services/pdf.service.js';
import { hasPermission } from '../src/services/permission.service.js';
import { reportInternals } from '../src/services/report.service.js';
import {
  createExpenseSchema,
  createInvoiceSchema,
  uploadDocumentSchema,
} from '../src/validation/finance.schemas.js';

test('invoice calculations normalize money and derive trusted server totals', () => {
  const invoice = financeInternals.calculateInvoice({
    lineItems: [
      { description: 'Campaign', quantity: 2, unitPrice: 10.005 },
      { description: 'Hosting', quantity: 1, unitPrice: 5 },
    ],
    taxRate: 10,
    discountAmount: 2,
  });
  assert.deepEqual(
    invoice.lineItems.map(({ unitPrice, amount }) => ({ unitPrice, amount })),
    [
      { unitPrice: 10.01, amount: 20.02 },
      { unitPrice: 5, amount: 5 },
    ],
  );
  assert.equal(invoice.subtotal, 25.02);
  assert.equal(invoice.taxAmount, 2.5);
  assert.equal(invoice.total, 25.52);
  assert.equal(invoice.balance, 25.52);
  assert.throws(
    () =>
      financeInternals.calculateInvoice({
        lineItems: [{ description: 'Work', quantity: 1, unitPrice: 10 }],
        discountAmount: 11,
      }),
    /Discount cannot exceed/,
  );
});

test('payroll totals reject deductions above gross pay', () => {
  assert.deepEqual(
    financeInternals.payrollTotals({
      baseSalary: 1000,
      allowances: [{ label: 'Bonus', amount: 125.5 }],
      deductions: [{ label: 'Tax', amount: 225.25 }],
    }),
    { grossPay: 1125.5, totalDeductions: 225.25, netPay: 900.25 },
  );
  assert.throws(
    () =>
      financeInternals.payrollTotals({
        baseSalary: 100,
        allowances: [],
        deductions: [{ label: 'Invalid', amount: 101 }],
      }),
    /Deductions cannot exceed/,
  );
});

test('payment ledger prevents overpayment and reverses only recorded amounts', () => {
  assert.deepEqual(financeInternals.paymentLedger(1000, 250, 750), {
    amountPaid: 1000,
    balance: 0,
    status: 'paid',
  });
  assert.deepEqual(financeInternals.paymentLedger(1000, 1000, 250, 'void'), {
    amountPaid: 750,
    balance: 250,
    status: 'partially_paid',
  });
  assert.throws(
    () => financeInternals.paymentLedger(1000, 250, 751),
    /exceed the outstanding balance/,
  );
  assert.throws(() => financeInternals.paymentLedger(1000, 100, 101, 'void'), /reversal exceeds/);
});

test('finance access remains company, department, and self scoped by role', () => {
  const department = new mongoose.Types.ObjectId();
  const delegated = new mongoose.Types.ObjectId();
  const ceo = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.CEO };
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    department,
    authorizedDepartments: [delegated],
  };
  const employee = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.EMPLOYEE };

  assert.deepEqual(invoiceScope(ceo), {});
  assert.deepEqual(payrollScope(ceo), {});
  assert.deepEqual(invoiceScope(supervisor).department.$in, [
    department.toString(),
    delegated.toString(),
  ]);
  assert.equal(expenseScope(supervisor).$or[0].submittedBy, supervisor._id);
  assert.deepEqual(expenseScope(employee), { submittedBy: employee._id });
  assert.deepEqual(payrollScope(employee), {
    employee: employee._id,
    status: { $in: ['approved', 'paid'] },
  });
  assert.deepEqual(reportEmployeeScope(employee), { _id: employee._id });
  assert.equal(hasPermission(employee, PERMISSIONS.INVOICES_READ_DEPARTMENT), false);
  assert.equal(hasPermission(supervisor, PERMISSIONS.PAYROLL_MANAGE), false);
  assert.equal(NOTIFICATION_TYPES.FINANCE, 'finance');
});

test('document upload validation checks signatures and rejects disguised files', () => {
  assert.deepEqual(documentInternals.detectedFile(Buffer.from('%PDF-1.7 sample'), 'invoice.pdf'), {
    extension: 'pdf',
    mimeType: 'application/pdf',
  });
  assert.deepEqual(
    documentInternals.detectedFile(Buffer.from('reference,total\nINV-1,12'), 'report.csv'),
    { extension: 'csv', mimeType: 'text/csv' },
  );
  assert.throws(
    () => documentInternals.detectedFile(Buffer.from('not really a pdf'), 'malware.pdf'),
    /contents do not match/,
  );
  assert.equal(documentInternals.safeFilename(encodeURIComponent('../bad?.pdf')), 'bad_.pdf');
});

test('reports enforce bounded ranges and CSV exports neutralize spreadsheet formulas', () => {
  assert.deepEqual(
    reportInternals.range({ from: '2026-01-01', to: '2026-01-31' }).from,
    new Date('2026-01-01'),
  );
  assert.throws(
    () => reportInternals.range({ from: '2026-01-01', to: '2027-02-01' }),
    /cannot exceed 366 days/,
  );
  const csv = reportInternals.reportToCsv({
    rows: [{ reference: '=HYPERLINK("bad")', description: 'safe, quoted', amount: 12 }],
  });
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /"safe, quoted"/);
});

test('Phase 8 API contracts reject invalid dates, money, and entity metadata', () => {
  const id = 'a'.repeat(24);
  const validInvoice = createInvoiceSchema.safeParse({
    body: {
      client: id,
      issueDate: '2026-12-12',
      dueDate: '2026-12-20',
      lineItems: [{ description: 'Service', quantity: 1, unitPrice: 500 }],
    },
  });
  assert.equal(validInvoice.success, true);
  assert.equal(
    createInvoiceSchema.safeParse({
      body: {
        client: id,
        issueDate: '2026-12-20',
        dueDate: '2026-12-12',
        lineItems: [{ description: 'Service', quantity: 1, unitPrice: 500 }],
      },
    }).success,
    false,
  );
  assert.equal(
    createExpenseSchema.safeParse({
      body: {
        category: 'travel',
        merchant: 'Airline',
        expenseDate: '2026-12-12',
        amount: -1,
        description: 'Client meeting',
      },
    }).success,
    false,
  );
  assert.equal(
    uploadDocumentSchema.safeParse({
      query: { title: 'Contract', category: 'contract', visibility: 'entity' },
    }).success,
    false,
  );
});

test('invoice, payslip, and report exports produce real PDF documents', async () => {
  const [invoice, payslip, report] = await Promise.all([
    createInvoicePdf({
      invoiceNumber: 'INV-TEST',
      client: { name: 'Example Client' },
      issueDate: new Date('2026-12-01'),
      dueDate: new Date('2026-12-31'),
      currency: 'USD',
      lineItems: [{ description: 'Consulting', quantity: 1, unitPrice: 100, amount: 100 }],
      subtotal: 100,
      taxRate: 0,
      taxAmount: 0,
      discountAmount: 0,
      total: 100,
      amountPaid: 0,
      balance: 100,
    }),
    createPayslipPdf({
      payrollNumber: 'PRL-TEST',
      period: '2026-12',
      employee: { firstName: 'Test', lastName: 'Employee', employeeId: 'EMP-TEST' },
      department: { name: 'Operations' },
      currency: 'USD',
      baseSalary: 1000,
      allowances: [],
      deductions: [],
      grossPay: 1000,
      totalDeductions: 0,
      netPay: 1000,
      status: 'approved',
    }),
    createReportPdf({
      title: 'Test report',
      from: '2026-12-01',
      to: '2026-12-31',
      metrics: { records: 1 },
      rows: [{ reference: 'TEST-1' }],
    }),
  ]);
  for (const output of [invoice, payslip, report]) {
    assert.equal(output.subarray(0, 4).toString(), '%PDF');
    assert.ok(output.length > 500);
  }
});
