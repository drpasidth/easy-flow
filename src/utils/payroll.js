// Payroll (เงินเดือน) helpers: salary calculation, social security (ประกันสังคม),
// withholding tax on salary (progressive personal income tax) and the yearly ภ.ง.ด.91 summary.
// Rates and allowances are editable in Settings > Payroll Settings (collection "payrollSettings").

export const PAY_TYPES = { monthly: 'รายเดือน', daily: 'รายวัน' };

// Default Thai personal income tax setup. Check the current values with the Revenue Department before real use.
export const DEFAULT_PAYROLL_SETTINGS = {
  personalAllowance: 60000,   // ค่าลดหย่อนส่วนตัว
  spouseAllowance: 60000,     // ค่าลดหย่อนคู่สมรสที่ไม่มีเงินได้ (per spouse)
  childAllowance: 30000,      // ค่าลดหย่อนบุตร (per child)
  parentAllowance: 30000,     // ค่าลดหย่อนบิดามารดา (per parent)
  expenseRate: 50,            // ค่าใช้จ่ายเหมา (% of employment income)
  expenseMax: 100000,         // ค่าใช้จ่ายเหมา เพดานต่อปี
  ssoRate: 5,                 // ประกันสังคม employee contribution (%)
  ssoMaxMonthly: 750,         // ประกันสังคม เพดานต่อเดือน
  brackets: [
    { upTo: 150000, rate: 0 },
    { upTo: 300000, rate: 5 },
    { upTo: 500000, rate: 10 },
    { upTo: 750000, rate: 15 },
    { upTo: 1000000, rate: 20 },
    { upTo: 2000000, rate: 25 },
    { upTo: 5000000, rate: 30 },
    { upTo: null, rate: 35 },     // null = no upper limit
  ],
};

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Fills in missing settings from the defaults (old or partial saves).
export function normalizePayrollSettings(s) {
  const src = s && typeof s === 'object' ? s : {};
  const brackets = Array.isArray(src.brackets) && src.brackets.length ? src.brackets : DEFAULT_PAYROLL_SETTINGS.brackets;
  return { ...DEFAULT_PAYROLL_SETTINGS, ...src, brackets };
}

// Progressive tax on net annual income. Each bracket covers income up to its upTo value.
export function progressiveTax(net, brackets) {
  const income = Math.max(0, Number(net) || 0);
  let tax = 0;
  let lower = 0;
  for (const b of brackets) {
    const upper = b.upTo == null ? Infinity : Number(b.upTo);
    if (income > lower) {
      tax += (Math.min(income, upper) - lower) * (Number(b.rate) || 0) / 100;
    }
    lower = upper;
    if (income <= upper) break;
  }
  return r2(tax);
}

// Allowances for one employee for a full year (ลดหย่อน).
export function allowanceOf(emp, s) {
  const e = emp || {};
  return (Number(s.personalAllowance) || 0)
    + (e.spouse ? Number(s.spouseAllowance) || 0 : 0)
    + (Number(e.children) || 0) * (Number(s.childAllowance) || 0)
    + (Number(e.parents) || 0) * (Number(s.parentAllowance) || 0);
}

// Annual income breakdown used for ภ.ง.ด.91 and for monthly withholding.
export function annualBreakdown(emp, income, sso, s) {
  const e = emp || {};
  const expense = r2(Math.min(income * (Number(s.expenseRate) || 0) / 100, Number(s.expenseMax) || 0));
  const allowance = r2(allowanceOf(e, s));
  const other = r2(Number(e.otherDeductionYear) || 0);
  const taxable = r2(Math.max(0, income - expense - allowance - sso - other));
  return { income: r2(income), expense, allowance, sso: r2(sso), other, taxable };
}

// Employee social security contribution for one month.
export function ssoOf(gross, emp, s) {
  if (!emp || !emp.socialSecurity) return 0;
  return r2(Math.min((Number(gross) || 0) * (Number(s.ssoRate) || 0) / 100, Number(s.ssoMaxMonthly) || 0));
}

// Monthly withholding: annual tax on this month's pay x 12, then divided by 12.
// This is an estimate. Adjust the amount manually when the real yearly pay differs.
export function monthlyWithholding(emp, s, gross, sso) {
  const b = annualBreakdown(emp, (Number(gross) || 0) * 12, (Number(sso) || 0) * 12, s);
  return r2(progressiveTax(b.taxable, s.brackets) / 12);
}

// Step-by-step breakdown of the monthly withholding (used by the hover popup on Payroll).
// Returns the same tax as monthlyWithholding, plus the intermediate figures.
export function monthlyWithholdingBreakdown(emp, settings, gross, sso) {
  const s = normalizePayrollSettings(settings);
  const annualIncome = r2((Number(gross) || 0) * 12);
  const annualSso = r2((Number(sso) || 0) * 12);
  const b = annualBreakdown(emp, annualIncome, annualSso, s);
  const annualTax = progressiveTax(b.taxable, s.brackets);
  // Tax per bracket, only for brackets the taxable income reaches.
  const bands = [];
  let lower = 0;
  for (const br of s.brackets) {
    const upper = br.upTo == null ? Infinity : Number(br.upTo);
    if (b.taxable > lower) {
      const amount = r2(Math.min(b.taxable, upper) - lower);
      bands.push({ from: lower, to: br.upTo, rate: Number(br.rate) || 0, amount, tax: r2(amount * (Number(br.rate) || 0) / 100) });
    }
    lower = upper;
    if (b.taxable <= upper) break;
  }
  return {
    annualIncome,
    annualSso,
    expenseRate: Number(s.expenseRate) || 0,
    expenseMax: Number(s.expenseMax) || 0,
    ...b,
    bands,
    annualTax,
    monthlyTax: r2(annualTax / 12),
  };
}

// Recalculates one pay row. Inputs (days, otherIncome, otherDeduction) are kept as typed.
export function calcPayrollRow(row, emp, s) {
  const rate = Number(row.rate) || 0;
  const base = r2(row.payType === 'daily' ? rate * (Number(row.days) || 0) : rate);
  const gross = r2(base + (Number(row.otherIncome) || 0));
  const sso = ssoOf(gross, emp, s);
  const taxWithheld = monthlyWithholding(emp, s, gross, sso);
  const net = r2(gross - sso - taxWithheld - (Number(row.otherDeduction) || 0));
  return { ...row, base, gross, sso, taxWithheld, net };
}

// Yearly ภ.ง.ด.91 figures per employee, from the pay rows saved in that year.
export function annualSummaryRows(employees, runs, year, s) {
  const y = String(year);
  return employees
    .map((emp) => {
      const mine = runs.filter((r) => r.employeeId === emp.id && String(r.period).startsWith(y));
      if (!mine.length) return null;
      const income = mine.reduce((a, r) => a + (Number(r.gross) || 0), 0);
      const sso = mine.reduce((a, r) => a + (Number(r.sso) || 0), 0);
      const withheld = mine.reduce((a, r) => a + (Number(r.taxWithheld) || 0), 0);
      const b = annualBreakdown(emp, income, sso, s);
      const tax = progressiveTax(b.taxable, s.brackets);
      return {
        id: emp.id,
        code: emp.code,
        name: emp.name,
        months: mine.length,
        ...b,
        tax,
        withheld: r2(withheld),
        due: r2(tax - withheld), // positive = pay more, negative = refund
      };
    })
    .filter(Boolean);
}
