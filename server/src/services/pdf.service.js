import PDFDocument from 'pdfkit';

function money(value, currency) {
  return `${currency} ${Number(value).toFixed(2)}`;
}

function toBuffer(build) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ margin: 48, size: 'A4', info: { Author: 'MetlifeDM LLC' } });
    const chunks = [];
    document.on('data', (chunk) => chunks.push(chunk));
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);
    build(document);
    document.end();
  });
}

function heading(document, title, reference) {
  document.fillColor('#0A2342').fontSize(22).font('Helvetica-Bold').text('METLIFEDM LLC');
  document.moveDown(0.25).fontSize(16).text(title);
  document.fillColor('#555555').fontSize(10).font('Helvetica').text(reference);
  document.moveDown(1.5).fillColor('#111111');
}

export function createInvoicePdf(invoice) {
  return toBuffer((document) => {
    heading(document, 'INVOICE', invoice.invoiceNumber);
    document.fontSize(10).text(`Client: ${invoice.client?.name ?? ''}`);
    document.text(`Issue date: ${new Date(invoice.issueDate).toLocaleDateString('en-US')}`);
    document.text(`Due date: ${new Date(invoice.dueDate).toLocaleDateString('en-US')}`);
    if (invoice.project) document.text(`Project: ${invoice.project.name}`);
    document.moveDown(1.5);
    document
      .font('Helvetica-Bold')
      .text('Description', 48, document.y, { continued: true, width: 260 });
    document.text('Qty', 320, document.y, { continued: true, width: 55, align: 'right' });
    document.text('Rate', 380, document.y, { continued: true, width: 80, align: 'right' });
    document.text('Amount', 465, document.y, { width: 80, align: 'right' });
    document.moveDown(0.5).font('Helvetica');
    invoice.lineItems.forEach((line) => {
      const y = document.y;
      document.text(line.description, 48, y, { width: 260 });
      document.text(String(line.quantity), 320, y, { width: 55, align: 'right' });
      document.text(money(line.unitPrice, invoice.currency), 380, y, { width: 80, align: 'right' });
      document.text(money(line.amount, invoice.currency), 465, y, { width: 80, align: 'right' });
      document.y = Math.max(document.y, y + 20);
    });
    document.moveDown();
    const totals = [
      ['Subtotal', invoice.subtotal],
      [`Tax (${invoice.taxRate}%)`, invoice.taxAmount],
      ['Discount', -invoice.discountAmount],
      ['Total', invoice.total],
      ['Paid', invoice.amountPaid],
      ['Balance', invoice.balance],
    ];
    totals.forEach(([label, value], index) => {
      document.font(index >= 3 ? 'Helvetica-Bold' : 'Helvetica');
      document.text(`${label}: ${money(value, invoice.currency)}`, 350, document.y, {
        width: 195,
        align: 'right',
      });
    });
    if (invoice.notes)
      document
        .moveDown(1.5)
        .font('Helvetica-Bold')
        .text('Notes')
        .font('Helvetica')
        .text(invoice.notes);
    if (invoice.terms)
      document
        .moveDown()
        .font('Helvetica-Bold')
        .text('Terms')
        .font('Helvetica')
        .text(invoice.terms);
    document
      .moveDown(2)
      .fontSize(9)
      .fillColor('#666666')
      .text('This invoice records an amount due. It does not process payment.');
  });
}

export function createPayslipPdf(record) {
  return toBuffer((document) => {
    heading(document, 'PAYSLIP', `${record.payrollNumber} - ${record.period}`);
    document
      .fontSize(10)
      .text(`Employee: ${record.employee?.firstName ?? ''} ${record.employee?.lastName ?? ''}`);
    document.text(`Employee ID: ${record.employee?.employeeId ?? ''}`);
    document.text(`Department: ${record.department?.name ?? 'Unassigned'}`);
    document.moveDown(1.5).font('Helvetica-Bold').text('Earnings');
    document.font('Helvetica').text(`Base salary: ${money(record.baseSalary, record.currency)}`);
    record.allowances.forEach((item) =>
      document.text(`${item.label}: ${money(item.amount, record.currency)}`),
    );
    document
      .moveDown()
      .font('Helvetica-Bold')
      .text(`Gross pay: ${money(record.grossPay, record.currency)}`);
    document.moveDown().text('Deductions');
    document.font('Helvetica');
    record.deductions.forEach((item) =>
      document.text(`${item.label}: ${money(item.amount, record.currency)}`),
    );
    document.text(`Total deductions: ${money(record.totalDeductions, record.currency)}`);
    document
      .moveDown(1.5)
      .fontSize(16)
      .font('Helvetica-Bold')
      .fillColor('#0A2342')
      .text(`Net pay: ${money(record.netPay, record.currency)}`);
    document
      .moveDown()
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#666666')
      .text(`Status: ${record.status}`);
  });
}

export function createReportPdf(report) {
  return toBuffer((document) => {
    heading(document, report.title, `${report.from} to ${report.to}`);
    Object.entries(report.metrics).forEach(([key, value]) => {
      document.font('Helvetica-Bold').text(`${key.replaceAll('_', ' ')}: `, { continued: true });
      document.font('Helvetica').text(typeof value === 'number' ? value.toFixed(2) : String(value));
    });
    if (report.rows?.length) {
      document.moveDown(1.5).font('Helvetica-Bold').text('Details');
      report.rows.slice(0, 100).forEach((row) => {
        document.moveDown(0.3).font('Helvetica').fontSize(8).text(Object.values(row).join(' | '));
      });
    }
  });
}
