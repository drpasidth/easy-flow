import React, { useRef, useState } from 'react';
import { DATE_PRESETS, presetRange, monthKey } from './Journal';
import { accountMapOf, trialBalance, profitAndLoss, balanceSheet, cashFlow, financialRatios, bankStatement } from '../utils/financialStatements';
import { bankAccountOptions } from '../utils/bankPosting';
import { exportStatementExcel, exportStatementPdf } from '../utils/statementExport';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amt = (n) => (Number(n) ? money(n) : '');

const TITLES = {
  trial_balance: 'Trial Balance (งบทดลอง)',
  profit_loss: 'Profit & Loss (งบกำไรขาดทุน)',
  balance_sheet: 'Balance Sheet (งบแสดงฐานะการเงิน)',
  cash_flow: 'Cash Flow Statement (งบกระแสเงินสด)',
  financial_ratios: 'Financial Ratios (อัตราส่วนทางการเงิน)',
  bank_reconciliation: 'Bank Reconciliation Statement (รายการเดินบัญชีธนาคาร)',
};

// Bank statement for one bank account chosen from the chart of accounts, with an optional
// bank-statement balance to compare against the book balance.
function BankReconciliationView({ journals, accountMap, range, bankOptions }) {
  const [code, setCode] = useState(bankOptions[0]?.code || '');
  const [statementBal, setStatementBal] = useState('');
  if (bankOptions.length === 0) {
    return (
      <div className="card">
        ไม่พบบัญชีธนาคารในผังบัญชี (รหัส 11xx ที่ชื่อมีคำว่า "ธนาคาร" หรือ "เงินฝาก")
      </div>
    );
  }
  const selected = bankOptions.find((b) => b.code === code) || bankOptions[0];
  const st = bankStatement(journals, accountMap, range, selected.code);
  const hasStatement = statementBal !== '' && !Number.isNaN(Number(statementBal));
  const diff = hasStatement ? Math.round((Number(statementBal) - st.closing) * 100) / 100 : null;
  return (
    <>
      <div className="card" style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <span style={{ fontWeight: 600 }}>🏦 ธนาคาร</span>
        <select value={selected.code} onChange={(e) => setCode(e.target.value)} style={{ padding: '4px 8px', minWidth: 280 }}>
          {bankOptions.map((b) => <option key={b.code} value={b.code}>{b.code} {b.label}</option>)}
        </select>
      </div>
      <div className="card">
        <div className="card-header">
          <span className="card-title">{selected.code} {selected.label}</span>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>วันที่</th><th>เลขที่</th><th>รายการ</th>
              <th className="text-end">ฝาก (Dr)</th><th className="text-end">ถอน (Cr)</th><th className="text-end">คงเหลือ</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ fontWeight: 600 }}>
              <td colSpan={5} className="text-end">ยอดยกมา (Opening balance)</td>
              <td className="text-end">{money(st.opening)}</td>
            </tr>
            {st.rows.length === 0 && (
              <tr><td colSpan={6} className="text-muted">ไม่มีรายการเคลื่อนไหวในช่วงที่เลือก</td></tr>
            )}
            {st.rows.map((r, i) => (
              <tr key={`${r.no}-${i}`}>
                <td>{r.date}</td>
                <td>{r.no || r.ref}</td>
                <td>{r.description}</td>
                <td className="text-end">{amt(r.debit)}</td>
                <td className="text-end">{amt(r.credit)}</td>
                <td className="text-end">{money(r.balance)}</td>
              </tr>
            ))}
            <tr style={{ fontWeight: 600 }}>
              <td colSpan={3} className="text-end">รวมเคลื่อนไหว (Total)</td>
              <td className="text-end">{money(st.totalDebit)}</td>
              <td className="text-end">{money(st.totalCredit)}</td>
              <td />
            </tr>
            <tr style={{ fontWeight: 600 }}>
              <td colSpan={5} className="text-end">ยอดคงเหลือตามบัญชี (Closing balance per books)</td>
              <td className="text-end">{money(st.closing)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="card" style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <span style={{ fontWeight: 600 }}>Bank reconciliation</span>
        <label>ยอดคงเหลือตามใบแจ้งยอดธนาคาร</label>
        <input
          type="number"
          step="0.01"
          value={statementBal}
          onChange={(e) => setStatementBal(e.target.value)}
          placeholder="0.00"
          style={{ padding: '4px 8px', width: 160 }}
        />
        {diff !== null && (
          <span>
            ผลต่าง (Statement − Books): <strong>{money(diff)}</strong>{' '}
            <Badge ok={Math.abs(diff) < 0.005} yes="ตรงกัน" no="ไม่ตรง (ตรวจรายการเช็คค้างจ่าย/ฝากระหว่างทาง)" />
          </span>
        )}
      </div>
    </>
  );
}

const fmtRatio = (r) => {
  if (r.value === null || !Number.isFinite(r.value)) return '—';
  if (r.unit === '%') return `${(r.value * 100).toFixed(2)}%`;
  return `${r.value.toFixed(2)}x`;
};

function RatiosView({ journals, accountMap, range }) {
  const { ratios } = financialRatios(journals, accountMap, range);
  const groups = [...new Set(ratios.map((r) => r.group))];
  return (
    <>
      {groups.map((g) => (
        <div className="card" key={g} style={{ marginBottom: 12 }}>
          <div className="card-header"><span className="card-title">{g}</span></div>
          <table className="table">
            <thead>
              <tr><th>อัตราส่วน</th><th>สูตรคำนวณ</th><th className="text-end">ค่า</th><th>เกณฑ์</th></tr>
            </thead>
            <tbody>
              {ratios.filter((r) => r.group === g).map((r) => (
                <tr key={r.key}>
                  <td>{r.label}</td>
                  <td className="text-muted">{r.formula}</td>
                  <td className="text-end" style={{ fontWeight: 600 }}>{fmtRatio(r)}</td>
                  <td className="text-muted">{r.good}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}

function Badge({ ok, yes, no }) {
  return (
    <span className={`badge ${ok ? 'badge-confirmed' : 'badge-cancelled'}`}>{ok ? yes : no}</span>
  );
}

// Simple code / account / amount list used by P&L, Balance Sheet and Cash Flow.
function AmountRows({ rows, emptyText = 'ไม่มีรายการ' }) {
  if (rows.length === 0) {
    return <tr><td colSpan={3} className="text-muted">{emptyText}</td></tr>;
  }
  return rows.map((r, i) => (
    <tr key={`${r.code}-${i}`}>
      <td>{r.code}</td>
      <td>{r.name}</td>
      <td className="text-end">{money(r.amount)}</td>
    </tr>
  ));
}

function TotalRow({ label, value, strong = true }) {
  return (
    <tr style={{ fontWeight: strong ? 600 : 400 }}>
      <td colSpan={2} className="text-end">{label}</td>
      <td className="text-end">{money(value)}</td>
    </tr>
  );
}

function TrialBalanceView({ journals, accountMap, range }) {
  const tb = trialBalance(journals, accountMap, range);
  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title">Trial Balance</span>
        <Badge ok={tb.balanced} yes="Balanced · Dr = Cr" no="Not balanced" />
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>รหัส</th>
            <th>ชื่อบัญชี</th>
            <th className="text-end">Debit</th>
            <th className="text-end">Credit</th>
            <th className="text-end">Balance Dr</th>
            <th className="text-end">Balance Cr</th>
          </tr>
        </thead>
        <tbody>
          {tb.rows.length === 0 && (
            <tr><td colSpan={6} className="text-muted">ไม่มีรายการในช่วงที่เลือก</td></tr>
          )}
          {tb.rows.map((r) => (
            <tr key={r.code}>
              <td>{r.code}</td>
              <td>{r.name}</td>
              <td className="text-end">{amt(r.debit)}</td>
              <td className="text-end">{amt(r.credit)}</td>
              <td className="text-end">{amt(r.balanceDr)}</td>
              <td className="text-end">{amt(r.balanceCr)}</td>
            </tr>
          ))}
          {tb.rows.length > 0 && (
            <tr style={{ fontWeight: 600 }}>
              <td colSpan={2} className="text-end">รวม (Total)</td>
              <td className="text-end">{money(tb.totals.debit)}</td>
              <td className="text-end">{money(tb.totals.credit)}</td>
              <td className="text-end">{money(tb.totals.balanceDr)}</td>
              <td className="text-end">{money(tb.totals.balanceCr)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function ProfitLossView({ journals, accountMap, range }) {
  const pl = profitAndLoss(journals, accountMap, range);
  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title">Profit & Loss</span>
        <Badge ok={pl.netProfit >= 0} yes="กำไรสุทธิ · Net profit" no="ขาดทุนสุทธิ · Net loss" />
      </div>
      <table className="table">
        <thead>
          <tr><th>รหัส</th><th>รายได้ (Revenue)</th><th className="text-end">จำนวนเงิน</th></tr>
        </thead>
        <tbody>
          <AmountRows rows={pl.revenue} emptyText="ไม่มีรายได้ในช่วงนี้" />
          <TotalRow label="รวมรายได้ (Total revenue)" value={pl.totalRevenue} />
        </tbody>
      </table>
      <table className="table" style={{ marginTop: 12 }}>
        <thead>
          <tr><th>รหัส</th><th>ค่าใช้จ่าย (Expenses)</th><th className="text-end">จำนวนเงิน</th></tr>
        </thead>
        <tbody>
          <AmountRows rows={pl.expenses} emptyText="ไม่มีค่าใช้จ่ายในช่วงนี้" />
          <TotalRow label="รวมค่าใช้จ่าย (Total expenses)" value={pl.totalExpenses} />
        </tbody>
      </table>
      <table className="table" style={{ marginTop: 12 }}>
        <tbody>
          <TotalRow label={pl.netProfit >= 0 ? 'กำไรสุทธิ (Net profit)' : 'ขาดทุนสุทธิ (Net loss)'} value={pl.netProfit} />
        </tbody>
      </table>
    </div>
  );
}

function BalanceSheetView({ journals, accountMap, range }) {
  const bs = balanceSheet(journals, accountMap, range);
  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title">Balance Sheet</span>
        <Badge ok={bs.balanced} yes="Assets = Liabilities + Equity" no="Not balanced" />
      </div>
      <table className="table">
        <thead>
          <tr><th>รหัส</th><th>สินทรัพย์ (Assets)</th><th className="text-end">จำนวนเงิน</th></tr>
        </thead>
        <tbody>
          <AmountRows rows={bs.assets} emptyText="ไม่มีสินทรัพย์" />
          <TotalRow label="รวมสินทรัพย์ (Total assets)" value={bs.totalAssets} />
        </tbody>
      </table>
      <table className="table" style={{ marginTop: 12 }}>
        <thead>
          <tr><th>รหัส</th><th>หนี้สิน (Liabilities)</th><th className="text-end">จำนวนเงิน</th></tr>
        </thead>
        <tbody>
          <AmountRows rows={bs.liabilities} emptyText="ไม่มีหนี้สิน" />
          <TotalRow label="รวมหนี้สิน (Total liabilities)" value={bs.totalLiabilities} />
        </tbody>
      </table>
      <table className="table" style={{ marginTop: 12 }}>
        <thead>
          <tr><th>รหัส</th><th>ส่วนของผู้ถือหุ้น (Equity)</th><th className="text-end">จำนวนเงิน</th></tr>
        </thead>
        <tbody>
          <AmountRows rows={bs.equity} emptyText="ไม่มีส่วนของผู้ถือหุ้น" />
          <TotalRow label="รวมส่วนของผู้ถือหุ้น (Total equity)" value={bs.totalEquity} />
          <TotalRow label="รวมหนี้สินและส่วนของผู้ถือหุ้น (Total liabilities & equity)" value={bs.totalLiabilitiesAndEquity} />
        </tbody>
      </table>
    </div>
  );
}

function CashFlowView({ journals, accountMap, range }) {
  const cf = cashFlow(journals, accountMap, range);
  const section = (title, netLabel, key) => (
    <>
      <tr><td colSpan={3} style={{ fontWeight: 600, paddingTop: 12 }}>{title}</td></tr>
      <AmountRows rows={cf.sections[key]} emptyText="ไม่มีรายการ" />
      <TotalRow label={netLabel} value={cf.totals[key]} />
    </>
  );
  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title">Cash Flow (direct method)</span>
        <Badge ok={cf.reconciled} yes="Reconciled with cash" no="Check cash accounts" />
      </div>
      <table className="table">
        <thead>
          <tr><th>รหัส</th><th>รายการ (ลูกหนี้/เจ้าหนี้ ฯลฯ คู่กับเงินสด)</th><th className="text-end">เงินเข้า (+) / ออก (-)</th></tr>
        </thead>
        <tbody>
          <TotalRow label="เงินสดต้นงวด (Opening cash)" value={cf.opening} />
          {section('กิจกรรมดำเนินงาน (Operating activities)', 'เงินสดสุทธิจากกิจกรรมดำเนินงาน', 'operating')}
          {section('กิจกรรมลงทุน (Investing activities)', 'เงินสดสุทธิจากกิจกรรมลงทุน', 'investing')}
          {section('กิจกรรมจัดหาเงิน (Financing activities)', 'เงินสดสุทธิจากกิจกรรมจัดหาเงิน', 'financing')}
          <TotalRow label="เงินสดสุทธิเพิ่มขึ้น (ลดลง) (Net change in cash)" value={cf.netChange} />
          <TotalRow label="เงินสดปลายงวด (Closing cash)" value={cf.closing} />
        </tbody>
      </table>
    </div>
  );
}

export default function FinancialStatements({ view, journals, accounts }) {
  const now = new Date();
  const [preset, setPreset] = useState('year');
  const [customFrom, setCustomFrom] = useState(monthKey(now.getFullYear(), now.getMonth() + 1));
  const [customTo, setCustomTo] = useState(monthKey(now.getFullYear(), now.getMonth() + 1));
  const range = presetRange(preset, customFrom, customTo);
  const accountMap = accountMapOf(accounts);
  const bankOptions = bankAccountOptions(accounts);
  const isBalanceSheet = view === 'balance_sheet';
  const printRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  const onExcel = () => exportStatementExcel({ view, title: TITLES[view], journals, accountMap, range });
  const onPdf = async () => {
    setExporting(true);
    try {
      await exportStatementPdf({ view, element: printRef.current, range });
    } catch (err) {
      window.alert(`Export PDF failed: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="page-title">{TITLES[view]}</div>
        {view !== 'financial_ratios' && view !== 'bank_reconciliation' && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={onExcel}>Export Excel</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onPdf} disabled={exporting}>
              {exporting ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <span style={{ fontWeight: 600 }}>📅 Period</span>
        <select value={preset} onChange={(e) => setPreset(e.target.value)} style={{ padding: '4px 8px' }}>
          {DATE_PRESETS.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
        {preset === 'custom' && (
          <>
            <input type="month" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{ padding: '4px 8px' }} aria-label="From month" />
            <span>to</span>
            <input type="month" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{ padding: '4px 8px' }} aria-label="To month" />
          </>
        )}
        <span className="text-muted" style={{ marginLeft: 'auto' }}>
          {isBalanceSheet
            ? (range?.to ? `As of ${range.to}` : 'As of all entries')
            : (range ? `${range.from} to ${range.to}` : 'All dates')}
        </span>
      </div>

      <div ref={printRef}>
        {view === 'trial_balance' && <TrialBalanceView journals={journals} accountMap={accountMap} range={range} />}
        {view === 'profit_loss' && <ProfitLossView journals={journals} accountMap={accountMap} range={range} />}
        {view === 'balance_sheet' && <BalanceSheetView journals={journals} accountMap={accountMap} range={range} />}
        {view === 'cash_flow' && <CashFlowView journals={journals} accountMap={accountMap} range={range} />}
        {view === 'financial_ratios' && <RatiosView journals={journals} accountMap={accountMap} range={range} />}
        {view === 'bank_reconciliation' && (
          <BankReconciliationView journals={journals} accountMap={accountMap} range={range} bankOptions={bankOptions} />
        )}
      </div>
    </div>
  );
}
