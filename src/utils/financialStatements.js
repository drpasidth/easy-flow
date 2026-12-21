// Calculations for the Financial Statements, built from posted journal entries.
// Dates are YYYY-MM-DD strings. A range is { from, to }; null means "all dates".

const num = (v) => Number(v || 0);
const r2 = (n) => Math.round(n * 100) / 100;
const TYPE_BY_DIGIT = { 1: 'asset', 2: 'liability', 3: 'equity', 4: 'revenue', 5: 'expense', 6: 'expense' };

export function accountMapOf(accounts) {
  return Object.fromEntries((accounts || []).map((a) => [String(a.code), a]));
}

export function typeOf(code, accountMap) {
  const acc = accountMap[String(code)];
  if (acc?.type) return acc.type;
  return TYPE_BY_DIGIT[String(code)[0]] || 'asset';
}

function nameOf(code, accountMap, fallback) {
  const acc = accountMap[String(code)];
  return acc?.nameTh || acc?.nameEn || fallback || String(code);
}

// All journal lines whose entry date falls inside the range (from/to optional).
function linesIn(journals, range) {
  const from = range?.from || null;
  const to = range?.to || null;
  const out = [];
  for (const je of journals) {
    if (from && je.date < from) continue;
    if (to && je.date > to) continue;
    for (const l of je.lines || []) out.push({ ...l, code: String(l.code) });
  }
  return out;
}

// Net movement (debit - credit) per account, sorted by code.
function netByAccount(journals, accountMap, range) {
  const m = new Map();
  for (const l of linesIn(journals, range)) {
    const row = m.get(l.code) || { code: l.code, name: nameOf(l.code, accountMap, l.name), type: typeOf(l.code, accountMap), net: 0 };
    row.net += num(l.debit) - num(l.credit);
    m.set(l.code, row);
  }
  return [...m.values()].sort((a, b) => a.code.localeCompare(b.code));
}

// ---- Trial Balance ----
export function trialBalance(journals, accountMap, range) {
  const m = new Map();
  for (const l of linesIn(journals, range)) {
    const row = m.get(l.code) || { code: l.code, name: nameOf(l.code, accountMap, l.name), debit: 0, credit: 0 };
    row.debit += num(l.debit);
    row.credit += num(l.credit);
    m.set(l.code, row);
  }
  const rows = [...m.values()].sort((a, b) => a.code.localeCompare(b.code)).map((r) => {
    const net = r2(r.debit - r.credit);
    return { ...r, debit: r2(r.debit), credit: r2(r.credit), balanceDr: net > 0 ? net : 0, balanceCr: net < 0 ? -net : 0 };
  });
  const sum = (key) => r2(rows.reduce((s, r) => s + r[key], 0));
  const totals = { debit: sum('debit'), credit: sum('credit'), balanceDr: sum('balanceDr'), balanceCr: sum('balanceCr') };
  return { rows, totals, balanced: Math.abs(totals.debit - totals.credit) < 0.005 };
}

// ---- Bank statement (รายการเดินบัญชีธนาคาร) for one bank account ----
// Opening = net movement before range.from; rows = movements inside the range with a running balance.
export function bankStatement(journals, accountMap, range, code) {
  const from = range?.from || null;
  const to = range?.to || null;
  const key = String(code);
  let opening = 0;
  const moves = [];
  for (const je of journals) {
    for (const l of je.lines || []) {
      if (String(l.code) !== key) continue;
      const net = num(l.debit) - num(l.credit);
      if (from && je.date < from) { opening += net; continue; }
      if (to && je.date > to) continue;
      moves.push({
        date: je.date || '',
        no: je.no || '',
        ref: je.ref || '',
        description: je.description || '',
        debit: r2(num(l.debit)),
        credit: r2(num(l.credit)),
      });
    }
  }
  moves.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let balance = r2(opening);
  const rows = moves.map((m) => {
    balance = r2(balance + m.debit - m.credit);
    return { ...m, balance };
  });
  const totalDebit = r2(moves.reduce((s, m) => s + m.debit, 0));
  const totalCredit = r2(moves.reduce((s, m) => s + m.credit, 0));
  return {
    code: key,
    name: nameOf(key, accountMap, key),
    opening: r2(opening),
    rows,
    totalDebit,
    totalCredit,
    closing: r2(opening + totalDebit - totalCredit),
  };
}

// ---- Profit & Loss ----
export function profitAndLoss(journals, accountMap, range) {
  const accounts = netByAccount(journals, accountMap, range);
  const revenue = [];
  const expenses = [];
  for (const r of accounts) {
    if (r.type === 'revenue' && r2(-r.net) !== 0) revenue.push({ code: r.code, name: r.name, amount: r2(-r.net) });
    if (r.type === 'expense' && r2(r.net) !== 0) expenses.push({ code: r.code, name: r.name, amount: r2(r.net) });
  }
  const totalRevenue = r2(revenue.reduce((s, r) => s + r.amount, 0));
  const totalExpenses = r2(expenses.reduce((s, r) => s + r.amount, 0));
  return { revenue, expenses, totalRevenue, totalExpenses, netProfit: r2(totalRevenue - totalExpenses) };
}

// ---- Balance Sheet (balances as of range.to, cumulative from the first entry) ----
export function balanceSheet(journals, accountMap, range) {
  const accounts = netByAccount(journals, accountMap, { from: null, to: range?.to || null });
  const assets = [];
  const liabilities = [];
  const equity = [];
  let currentEarnings = 0;
  for (const r of accounts) {
    if (r.type === 'asset' && r2(r.net) !== 0) assets.push({ code: r.code, name: r.name, amount: r2(r.net) });
    if (r.type === 'liability' && r2(-r.net) !== 0) liabilities.push({ code: r.code, name: r.name, amount: r2(-r.net) });
    if (r.type === 'equity' && r2(-r.net) !== 0) equity.push({ code: r.code, name: r.name, amount: r2(-r.net) });
    if (r.type === 'revenue') currentEarnings += -r.net;
    if (r.type === 'expense') currentEarnings -= r.net;
  }
  // Profit not yet closed to retained earnings.
  equity.push({ code: '', name: 'กำไร(ขาดทุน)สุทธิ — Current year earnings', amount: r2(currentEarnings) });
  const totalAssets = r2(assets.reduce((s, r) => s + r.amount, 0));
  const totalLiabilities = r2(liabilities.reduce((s, r) => s + r.amount, 0));
  const totalEquity = r2(equity.reduce((s, r) => s + r.amount, 0));
  return {
    assets, liabilities, equity,
    totalAssets, totalLiabilities, totalEquity,
    totalLiabilitiesAndEquity: r2(totalLiabilities + totalEquity),
    balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.005,
  };
}

// ---- Financial Ratios ----
// Built from the balance sheet (as of range.to) and P&L (within range).
// Current assets = asset codes not starting with "12" (fixed assets); current liabilities = all liabilities.
// Inventory is detected by account name (สินค้า / inventory) for the quick ratio.
const INVENTORY_NAME = /สินค้า|inventory/i;

export function financialRatios(journals, accountMap, range) {
  const bs = balanceSheet(journals, accountMap, range);
  const pl = profitAndLoss(journals, accountMap, range);
  const div = (a, b) => (b ? a / b : null);

  const currentAssets = r2(bs.assets.filter((r) => !String(r.code).startsWith('12')).reduce((s, r) => s + r.amount, 0));
  const inventory = r2(bs.assets.filter((r) => INVENTORY_NAME.test(r.name)).reduce((s, r) => s + r.amount, 0));
  const currentLiabilities = bs.totalLiabilities;
  const totalAssets = bs.totalAssets;
  const totalLiabilities = bs.totalLiabilities;
  const totalEquity = bs.totalEquity;
  const netProfit = pl.netProfit;
  const revenue = pl.totalRevenue;

  const ratios = [
    { group: 'สภาพคล่อง (Liquidity)', key: 'current', label: 'Current Ratio', formula: 'สินทรัพย์หมุนเวียน ÷ หนี้สินหมุนเวียน', value: div(currentAssets, currentLiabilities), unit: 'x', good: 'ควรมากกว่า 1.5x' },
    { group: 'สภาพคล่อง (Liquidity)', key: 'quick', label: 'Quick Ratio', formula: '(สินทรัพย์หมุนเวียน − สินค้า) ÷ หนี้สินหมุนเวียน', value: div(currentAssets - inventory, currentLiabilities), unit: 'x', good: 'ควรมากกว่า 1.0x' },
    { group: 'ความสามารถในการทำกำไร (Profitability)', key: 'npm', label: 'Net Profit Margin', formula: 'กำไรสุทธิ ÷ รายได้รวม', value: div(netProfit, revenue), unit: '%', good: 'ยิ่งสูงยิ่งดี' },
    { group: 'ความสามารถในการทำกำไร (Profitability)', key: 'roa', label: 'Return on Assets (ROA)', formula: 'กำไรสุทธิ ÷ สินทรัพย์รวม', value: div(netProfit, totalAssets), unit: '%', good: 'ยิ่งสูงยิ่งดี' },
    { group: 'ความสามารถในการทำกำไร (Profitability)', key: 'roe', label: 'Return on Equity (ROE)', formula: 'กำไรสุทธิ ÷ ส่วนของผู้ถือหุ้น', value: div(netProfit, totalEquity), unit: '%', good: 'ยิ่งสูงยิ่งดี' },
    { group: 'โครงสร้างเงินทุน (Leverage)', key: 'de', label: 'Debt to Equity', formula: 'หนี้สินรวม ÷ ส่วนของผู้ถือหุ้น', value: div(totalLiabilities, totalEquity), unit: 'x', good: 'ยิ่งต่ำยิ่งดี' },
    { group: 'โครงสร้างเงินทุน (Leverage)', key: 'debtRatio', label: 'Debt Ratio', formula: 'หนี้สินรวม ÷ สินทรัพย์รวม', value: div(totalLiabilities, totalAssets), unit: '%', good: 'ยิ่งต่ำยิ่งดี' },
    { group: 'โครงสร้างเงินทุน (Leverage)', key: 'equityRatio', label: 'Equity Ratio', formula: 'ส่วนของผู้ถือหุ้น ÷ สินทรัพย์รวม', value: div(totalEquity, totalAssets), unit: '%', good: 'ยิ่งสูงยิ่งดี' },
  ];
  return { ratios, inputs: { currentAssets, inventory, currentLiabilities, totalAssets, totalLiabilities, totalEquity, revenue, netProfit } };
}

// ---- Cash Flow (direct method) ----
// A journal entry affects cash when it has at least one cash/bank line.
// Each non-cash line explains the cash movement: cash in/out = -(debit - credit).
// Sections: investing = accounts 12xx (fixed assets); financing = equity; everything else = operating.
const CASH_NAME = /เงินสด|เงินฝาก|cash|bank/i;

export function cashFlow(journals, accountMap, range) {
  const from = range?.from || null;
  const to = range?.to || null;
  const isCash = (code, name) => typeOf(code, accountMap) === 'asset' && CASH_NAME.test(nameOf(code, accountMap, name));
  const categoryOf = (code) => {
    if (typeOf(code, accountMap) === 'equity') return 'financing';
    if (String(code).startsWith('12')) return 'investing';
    return 'operating';
  };

  let opening = 0;
  let cashBalanceAtEnd = 0;
  const sections = { operating: new Map(), investing: new Map(), financing: new Map() };

  for (const je of journals) {
    const lines = (je.lines || []).map((l) => ({ ...l, code: String(l.code) }));
    const cashLines = lines.filter((l) => isCash(l.code, l.name));
    if (cashLines.length === 0) continue;
    const cashNet = r2(cashLines.reduce((s, l) => s + num(l.debit) - num(l.credit), 0));
    if (from && je.date < from) { opening += cashNet; cashBalanceAtEnd += cashNet; continue; }
    if (to && je.date > to) continue;
    cashBalanceAtEnd += cashNet;
    for (const l of lines) {
      if (isCash(l.code, l.name)) continue;
      const section = sections[categoryOf(l.code)];
      const amount = -(num(l.debit) - num(l.credit));
      const row = section.get(l.code) || { code: l.code, name: nameOf(l.code, accountMap, l.name), amount: 0 };
      row.amount += amount;
      section.set(l.code, row);
    }
  }

  const build = (map) => [...map.values()]
    .map((r) => ({ ...r, amount: r2(r.amount) }))
    .filter((r) => r.amount !== 0)
    .sort((a, b) => a.code.localeCompare(b.code));
  const out = {
    operating: build(sections.operating),
    investing: build(sections.investing),
    financing: build(sections.financing),
  };
  const subtotal = (rows) => r2(rows.reduce((s, r) => s + r.amount, 0));
  const totals = {
    operating: subtotal(out.operating),
    investing: subtotal(out.investing),
    financing: subtotal(out.financing),
  };
  const netChange = r2(totals.operating + totals.investing + totals.financing);
  const closing = r2(opening + netChange);
  return {
    sections: out,
    totals,
    opening: r2(opening),
    netChange,
    closing,
    cashBalanceAtEnd: r2(cashBalanceAtEnd),
    reconciled: Math.abs(closing - r2(cashBalanceAtEnd)) < 0.005,
  };
}
