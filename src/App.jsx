import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Plus, Edit, Trash2, Save, ArrowLeft, Search, RefreshCw, Printer, Truck, Download,
} from 'lucide-react';
import ShopeeImportModal from './components/ShopeeImportModal';
import SidebarMenu from './components/SidebarMenu';
import { useI18n } from './i18n/i18n';
import ChartOfAccounts from './components/ChartOfAccounts';
import JournalList from './components/Journal';
import FinancialStatements from './components/FinancialStatements';
import Currencies, { DEFAULT_CURRENCIES } from './components/Currencies';
import UserManagement from './components/UserManagement';
import AdminPanel from './components/AdminPanel';
import { useAuth } from './components/AuthGate';
import { DEFAULT_USERS, routeModule } from './data/users';
import { QuotationsList, QuotationForm } from './components/Quotations';
import Contacts from './components/Contacts';
import { contactKey, findContactByKey } from './utils/contactId';
import Products from './components/Products';
import StockIssueReceive from './components/StockIssueReceive';
import { PrintPreviewModal } from './components/PrintDocuments';
import { InvoicesList, InvoicePrint, InvoiceForm } from './components/Invoices';
import InvoicePreprintPrint from './components/PreprintInvoice';
import ActionMenu from './components/ActionMenu';
import { ReceiptsList, ReceiptPrint, ReceiptForm } from './components/Receipts';
import { CreditDebitNotePrint } from './components/CreditDebitNotes';
import SalesHistory from './components/SalesHistory';
import SalesReport from './components/SalesReport';
import VatReport from './components/VatReport';
import PP30Report from './components/PP30Report';
import InventoryReports from './components/InventoryReports';
import SalesReceivables from './components/SalesReceivables';
import PurchaseOrders from './components/PurchaseOrders';
import AccountPayables from './components/AccountPayables';
import PaymentOrders from './components/PaymentOrders';
import IncomeReceipts, { ChequeRegister } from './components/IncomeReceipts';
import { buildPayrollJournalLines } from './utils/bankPosting';
import { buildPaymentOrderLines, buildIncomeReceiptLines, buildChequeReceivedLines, buildChequeClearedLines, buildChequeClearedToReceivableLines } from './utils/bankPosting';
import WhtRecords from './components/WhtRecords';
import { whtRecordsFromPaymentOrder, isPaymentOrderRecord, whtRecordsFromPayroll, isPayrollRecord } from './utils/wht';
import Payroll from './components/Payroll';
import PayrollSettings from './components/PayrollSettings';
import { DEFAULT_PAYROLL_SETTINGS, normalizePayrollSettings } from './utils/payroll';
import DocCopies from './components/DocCopies';
import CompanySettings from './components/CompanySettings';
import { budgetYearRange, BUDGET_DATE_FIELDS, isInBudgetYear } from './utils/budgetYear';
import ProductDetail from './components/ProductDetail';
import { UNASSIGNED, locationMap, locationOnHand, lotQtyAt, allocateIssue, applyAllocation, moveAllocation, pieceAvailable } from './utils/stockLocations';
import { getDocThemeColor, themeStyle } from './utils/docTheme';
import './App.css';
import usePersistentState from './data/usePersistentState';
import {
  customers as sampleCustomers, employees, products as sampleProducts, VAT_RATE, STATUS_LABELS, defaultCompany,
} from './data/mockData';
import { STANDARD_COA, buildSalesJournalLines, buildReceiptJournalLines, withParents } from './data/chartOfAccounts';
import { templateAccounts } from './data/coaTemplates';
import JournalForm from './components/JournalForm';
import ProductionCosting from './components/ProductionCosting';
import ProductionOverheadSettings from './components/ProductionOverheadSettings';
import { DEFAULT_PRODUCTION_SETTINGS, normalizeProductionSettings } from './utils/productionCost';
import AiOcr from './components/AiOcr';
import AiChat from './components/AiChat';
import Dashboard from './components/Dashboard';
import UnitSelect from './components/UnitSelect';
import { normalizeProductUnits } from './utils/productUnits';
import ActivityLog from './components/ActivityLog';
import UserManual from './components/UserManual';
import { CreditDebitNotesList, CreditDebitNoteForm, CDN_TYPES } from './components/CreditDebitNotes';
import { docPrefix, docStartNumber, docNumberMode, normalizeDocNo } from './utils/docNumbers';

const formatCurrency = (n) => Number(n || 0).toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

// Local-date YYYY-MM-DD (toISOString() is UTC and shifts the day before 07:00 in Thailand).
const formatDate = (d) => {
  if (!d) return '';
  const date = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const formatDateTH = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear() + 543}`;
};

// Next running number: the highest existing number + 1, but never below the configured starting number.
const nextDocNo = (prefix, existing, startAt = 1) => {
  const nums = existing.map((e) => {
    const m = String(e.no || '').match(/(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  });
  const next = Math.max(...nums, startAt - 1, 0) + 1;
  return `${prefix}${String(next).padStart(5, '0')}`;
};

function App() {
  const { t } = useI18n();
  const [view, setView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [printMode, setPrintMode] = useState(false);

  // Hide scrollbar when in print mode
  useEffect(() => {
    if (printMode) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [printMode]);

  // Company information (Settings > Company Settings). Saved as a one-item list, like printSettings.
  const [companyList, setCompanyList] = usePersistentState('companySettings', [defaultCompany]);
  const company = useMemo(() => ({ ...defaultCompany, ...(companyList[0] || {}) }), [companyList]);
  const saveCompany = (rec) => setCompanyList([rec]);
  // Product units named in Company Settings (dropdown on products and transaction forms).
  const productUnits = useMemo(() => normalizeProductUnits(company.productUnits), [company]);

  // Sales orders state
  const [salesOrders, setSalesOrders] = usePersistentState('salesOrders', [
    {
      id: 1, no: 'SO00001', sodate: '2025-01-15', expectedDate: '2025-01-20',
      customerId: '1', customerName: 'บริษัท เอบีซี จำกัด', customerTaxId: '0105555000123',
      customerAddress: '123 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110',
      salespersonId: '1', salespersonName: 'สมชาย ใจดี',
      useVat: true, vatType: 'exclusive',
      discountType: 'amount', discount: 0, discountPercent: 0,
      projectName: 'โครงการทดสอบ', referenceDoc: 'QT00001', paymentTerms: 'เครดิต 30 วัน', note: 'ส่งภายในวันศุกร์',
      items: [
        { productId: '1', productName: 'คอมพิวเตอร์โน้ตบุ๊ก ดีลักซ์', productCode: 'P001', unit: 'เครื่อง', description: '', qty: 2, unitPrice: 35000, amount: 70000 },
        { productId: '2', productName: 'เมาส์ไร้สาย ergonomic', productCode: 'P002', unit: 'ชิ้น', description: '', qty: 5, unitPrice: 850, amount: 4250 },
      ],
      subtotal: 74250, vat: 5197.5, total: 79447.50, status: 'confirmed',
    },
    {
      id: 2, no: 'SO00002', sodate: '2025-01-16', expectedDate: '2025-01-22',
      customerId: '2', customerName: 'ห้างสรรพสินค้า XYZ', customerTaxId: '0105555000456',
      customerAddress: '456 ถนนรัชดาภิเษก แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400',
      salespersonId: '2', salespersonName: 'สoming สมใจ',
      useVat: true, vatType: 'exclusive',
      discountType: 'percent', discount: 3850, discountPercent: 10,
      projectName: '', referenceDoc: '', paymentTerms: 'เงินสด', note: '',
      items: [
        { productId: '3', productName: 'คีย์บอร์ด mécanique', productCode: 'P003', unit: 'ชิ้น', description: '', qty: 10, unitPrice: 2200, amount: 22000 },
        { productId: '4', productName: 'จอภาพ 24 นิ้ว Full HD', productCode: 'P004', unit: 'เครื่อง', description: '', qty: 3, unitPrice: 5500, amount: 16500 },
      ],
      subtotal: 38500, vat: 2425.5, total: 37075.5, status: 'partial',
    },
  ]);

  // Contacts and products (editable master data used by sales forms)
  const [contactList, setContactList] = usePersistentState('contacts',
    sampleCustomers.map((c) => ({ ...c, type: 'customer', contactPerson: '', email: '' })));
  const customers = contactList.filter((c) => c.type !== 'vendor');
  const [products, setProducts] = usePersistentState('products',
    sampleProducts.map((p) => ({ ...p, price: Number(p.price) || 0, cost: 0, onHand: 10 })));

  // Purchase orders
  const [purchaseOrders, setPurchaseOrders] = usePersistentState('purchaseOrders', []);
  const savePurchaseOrder = (rec) => {
    if (purchaseOrders.some((o) => o.id === rec.id)) setPurchaseOrders(purchaseOrders.map((o) => (o.id === rec.id ? rec : o)));
    else setPurchaseOrders([rec, ...purchaseOrders]);
  };
  const deletePurchaseOrder = (id) => setPurchaseOrders(purchaseOrders.filter((o) => o.id !== id));

  // Payment orders (ใบสั่งจ่าย) and withholding tax records (Tax > หัก ณ ที่จ่าย).
  // WHT lines of a payment order are stored as WHT records, so they are replaced on every save.
  const [paymentOrders, setPaymentOrders] = usePersistentState('paymentOrders', []);
  const [whtRecords, setWhtRecords] = usePersistentState('whtRecords', []);
  // A new transfer (โอนเงิน) is staged in Virtual Journals (VJ) and the user is taken there, like other manual entries.
  const postTransferToVJ = (je) => {
    const entry = addJournalEntry({ id: Date.now(), ...je });
    const target = entry.posted ? 'journals' : 'virtual_journals';
    setJournalNotice({
      view: target,
      text: entry.posted
        ? `บันทึกรายการ ${entry.no} ลงสมุดรายวัน (Journals) แล้ว`
        : `บันทึกรายการ ${entry.no} เป็นสมุดรายวันเสมือนแล้ว กด Post เพื่อลงสมุดรายวัน`,
    });
    setView(target);
  };
  const savePaymentOrder = (rec) => {
    const isNew = !paymentOrders.some((o) => o.id === rec.id);
    if (isNew) setPaymentOrders([rec, ...paymentOrders]);
    else setPaymentOrders(paymentOrders.map((o) => (o.id === rec.id ? rec : o)));
    setWhtRecords((prev) => [...prev.filter((r) => !isPaymentOrderRecord(r, rec.id)), ...whtRecordsFromPaymentOrder(rec)]);
    // Every new payment order is staged in Virtual Journals (cash uses 1110, transfer/cheque use the selected bank).
    if (isNew) {
      postTransferToVJ({
        date: rec.date,
        ref: rec.no,
        description: `ใบสั่งจ่าย ${rec.no} ${rec.vendorName || ''}`.trim(),
        lines: buildPaymentOrderLines(rec, rec.bankCode, chartOfAccounts),
      });
    }
  };
  const deletePaymentOrder = (id) => {
    setPaymentOrders((prev) => prev.filter((o) => o.id !== id));
    setWhtRecords((prev) => prev.filter((r) => !isPaymentOrderRecord(r, id)));
  };
  const saveWhtRecord = (rec) => {
    setWhtRecords((prev) => (prev.some((r) => r.id === rec.id) ? prev.map((r) => (r.id === rec.id ? rec : r)) : [rec, ...prev]));
  };
  const deleteWhtRecord = (id) => setWhtRecords((prev) => prev.filter((r) => r.id !== id));

  // Payroll (เงินเดือน): employees, monthly pay rows and tax settings (Settings > Payroll Settings).
  const [payrollEmployees, setPayrollEmployees] = usePersistentState('payrollEmployees', []);
  const [payrollRuns, setPayrollRuns] = usePersistentState('payrollRuns', []);
  const [payrollSettingsRaw, setPayrollSettings] = usePersistentState('payrollSettings', DEFAULT_PAYROLL_SETTINGS);
  const payrollSettings = useMemo(() => normalizePayrollSettings(payrollSettingsRaw), [payrollSettingsRaw]);

  // Production costing: one record per production lot (batch) with its materials, labour and overhead.
  const [productionLots, setProductionLots] = usePersistentState('productionLots', []);
  // Overhead formula and working hours used by Production Costing.
  const [productionSettingsRaw, setProductionSettings] = usePersistentState('productionSettings', DEFAULT_PRODUCTION_SETTINGS);
  const productionSettings = useMemo(() => normalizeProductionSettings(productionSettingsRaw), [productionSettingsRaw]);
  // Pay salary for a month: stages one VJ (Dr salary / Cr cash or bank, WHT payable, SSO payable).
  // Returns an error message, or null when posted.
  const paySalaryToVJ = ({ period, rows, date, payCode }) => {
    if (!rows.length) return 'กรุณาเลือกพนักงานที่จะจ่ายเงินเดือนอย่างน้อย 1 คน';
    // Duplicate check: an employee code already paid in this month cannot be paid again.
    const paidThisMonth = new Set(payrollRuns.filter((r) => r.period === period && r.paid).map((r) => String(r.code)));
    const dupCodes = [...new Set(rows.filter((r) => paidThisMonth.has(String(r.code))).map((r) => r.code))];
    if (dupCodes.length) return `รหัสพนักงานต่อไปนี้จ่ายแล้วในงวด ${period} ห้ามจ่ายซ้ำ: ${dupCodes.join(', ')}`;
    // Each batch gets its own VJ ref (PAY-2026-06, PAY-2026-06-2, ...). Rows already paid are never in a batch.
    let ref = `PAY-${period}`;
    for (let n = 2; journals.some((j) => j.ref === ref); n++) ref = `PAY-${period}-${n}`;
    let built;
    try {
      built = buildPayrollJournalLines(rows, payCode, chartOfAccounts);
    } catch (e) {
      return e.message;
    }
    postTransferToVJ({
      date,
      ref,
      description: `จ่ายเงินเดือน ${period} (${rows.length} คน)`,
      lines: built.lines,
    });
    // Mark the month's pay rows as paid (locks editing) and record the withholding tax in Tax > หัก ณ ที่จ่าย.
    const paidMonth = String(date).slice(0, 7);
    const paidIds = new Set(rows.map((r) => r.id));
    setPayrollRuns((prev) => prev.map((r) => (paidIds.has(r.id) && !r.paid ? { ...r, paid: true, paidDate: date, paidMonth } : r)));
    const withIdCard = rows.map((r) => ({ ...r, idCard: payrollEmployees.find((e) => e.id === r.employeeId)?.idCard || '' }));
    const newWht = whtRecordsFromPayroll(period, withIdCard, date);
    const newWhtIds = new Set(newWht.map((r) => r.id));
    setWhtRecords((prev) => [...prev.filter((r) => !newWhtIds.has(r.id)), ...newWht]);
    return null;
  };

  // Reset payroll for one month: removes its pay rows, its unposted payroll VJs and its WHT lines.
  // Returns an error message, or null when reset. Posted payroll JVs are in the ledger and are not removed.
  const resetPayrollPeriod = (period) => {
    const isPayVJ = (j) => j.ref === `PAY-${period}` || String(j.ref || '').startsWith(`PAY-${period}-`);
    const posted = journals.filter((j) => isPayVJ(j) && j.posted !== false);
    // A posted payroll JV may be reset only after it has been reversed (its reversal JV has reversalOf = its no).
    const reversedNos = new Set(journals.filter((j) => j.reversalOf).map((j) => j.reversalOf));
    const notReversed = posted.filter((j) => !reversedNos.has(j.no));
    if (notReversed.length) {
      return `ไม่สามารถ Reset ได้ เพราะมีรายการที่โพสต์ลงสมุดรายวัน (Journals) และยังไม่ได้กลับรายการ: ${notReversed.map((j) => j.no).join(', ')} กรุณากลับรายการ (Reverse) ก่อน`;
    }
    // Remove the payroll VJs, the posted originals, and their reversal JVs (each pair nets to zero).
    const payNos = new Set(posted.map((j) => j.no));
    setJournals((prev) => prev.filter((j) => !isPayVJ(j) && !(j.reversalOf && payNos.has(j.reversalOf))));
    setPayrollRuns((prev) => prev.filter((r) => r.period !== period));
    setWhtRecords((prev) => prev.filter((r) => !isPayrollRecord(r, period)));
    return null;
  };

  // Keep Tax > หัก ณ ที่จ่ายในรูปแบบ: every paid payroll row has a WHT record (also for salaries paid before this rule).
  useEffect(() => {
    const missing = [];
    for (const r of payrollRuns) {
      if (!r.paid) continue;
      const idCard = payrollEmployees.find((e) => e.id === r.employeeId)?.idCard || '';
      const [rec] = whtRecordsFromPayroll(r.period, [{ ...r, idCard }], r.paidDate);
      if (rec && !whtRecords.some((w) => w.id === rec.id)) missing.push(rec);
    }
    if (missing.length) setWhtRecords((prev) => [...prev, ...missing]);
  }, [payrollRuns, payrollEmployees, whtRecords]);

  // Receipts (ใบรับเงิน): money received from customers or refunds (retention, other).
  const [incomeReceipts, setIncomeReceipts] = usePersistentState('incomeReceipts', []);
  const saveIncomeReceipt = (rec) => {
    const isNew = !incomeReceipts.some((r) => r.id === rec.id);
    if (isNew) setIncomeReceipts([rec, ...incomeReceipts]);
    else setIncomeReceipts(incomeReceipts.map((r) => (r.id === rec.id ? rec : r)));
    // Cash and transfer receipts are staged in Virtual Journals when first saved (cash uses 1110, transfer uses the selected bank).
    if (isNew && rec.method !== 'cheque') {
      postTransferToVJ({
        date: rec.date,
        ref: rec.no,
        description: `ใบรับเงิน ${rec.no} ${rec.contactName || ''}`.trim(),
        lines: buildIncomeReceiptLines(rec, rec.bankCode, chartOfAccounts),
      });
    }
    // Cheque received (เช็ครับ) is staged on save: Dr 1112 ตั๋วเงินรับ / Cr 1110 ลูกหนี้การค้า.
    // When the cheque clears, the register posts Dr bank / Cr 1112 (postChequeToJV).
    if (isNew && rec.method === 'cheque') {
      postTransferToVJ({
        date: rec.date,
        ref: rec.no,
        description: `รับเช็ค ${rec.chequeNo || ''} ${rec.contactName || ''}`.trim(),
        lines: buildChequeReceivedLines(rec, chartOfAccounts),
      });
    }
  };
  // Cheque cleared (เช็คผ่านเข้าบัญชี): JV Dr chosen bank / Cr 1112 ตั๋วเงินรับ, dated on the clearing date.
  // The receive JV (Dr 1112 / Cr 1110) was already posted on save, so only 1112 is cleared here.
  const postChequeToJV = (rec, clearedDate, bankCode) => {
    if (!rec || rec.clearJvNo || rec.jvNo) return;
    if (!clearedDate) return window.alert('กรุณาเลือกวันที่เช็คผ่าน');
    if (!bankCode) return window.alert('กรุณาเลือกบัญชีธนาคาร');
    const ref = `${rec.no}-CLR`;
    // Guard against posting the clearing twice.
    const existing = journals.find((j) => j.ref === ref);
    if (existing) {
      setIncomeReceipts((prev) => prev.map((r) => (r.id === rec.id ? { ...r, clearJvNo: existing.no } : r)));
      return window.alert(`เช็ค ${rec.no} ลงบัญชีการเคลียร์แล้วในรายการ ${existing.no}`);
    }
    let lines;
    try {
      lines = buildChequeClearedLines(rec, bankCode, chartOfAccounts);
    } catch (e) {
      return window.alert(e.message);
    }
    const entry = addJournalEntry({
      id: Date.now(),
      date: clearedDate,
      ref,
      description: `เช็คผ่าน ${rec.chequeNo || ''} ${rec.contactName || ''}`.trim(),
      lines,
    });
    setIncomeReceipts((prev) => prev.map((r) => (r.id === rec.id ? { ...r, clearJvNo: entry.no, chequeClearedDate: clearedDate } : r)));
  };
  const deleteIncomeReceipt = (id) => setIncomeReceipts(incomeReceipts.filter((r) => r.id !== id));

  // Clearing a cheque from Create Receipt (no receive JV was posted on save):
  // JV Dr chosen bank / Cr ลูกหนี้ตามประเภทใบรับเงิน (ลูกหนี้การค้า 1110 for customers).
  const postReceiptChequeToJV = (row, clearedDate, bankCode) => {
    const rc = receipts.find((r) => r.id === row.receiptId);
    if (!rc || rc.clearJvNo) return;
    if (!clearedDate) return window.alert('กรุณาเลือกวันที่เช็คผ่าน');
    if (!bankCode) return window.alert('กรุณาเลือกบัญชีธนาคาร');
    const ref = `${rc.no}-CLR`;
    const existing = journals.find((j) => j.ref === ref);
    if (existing) {
      setReceipts(receipts.map((r) => (r.id === rc.id ? { ...r, clearJvNo: existing.no } : r)));
      return window.alert(`เช็ค ${rc.no} ลงบัญชีการเคลียร์แล้วในรายการ ${existing.no}`);
    }
    let lines;
    try {
      lines = buildChequeClearedToReceivableLines({ type: rc.type, amount: row.amount }, bankCode, chartOfAccounts);
    } catch (e) {
      return window.alert(e.message);
    }
    const entry = addJournalEntry({
      id: Date.now(),
      date: clearedDate,
      ref,
      description: `เช็คผ่าน ${rc.chequeNo || ''} ${rc.customerName || ''}`.trim(),
      lines,
    });
    setReceipts(receipts.map((r) => (r.id === rc.id ? { ...r, clearJvNo: entry.no, chequeClearedDate: clearedDate, clearBankCode: bankCode } : r)));
  };
  const clearChequeRow = (row, clearedDate, bankCode) => (row.fromReceipt
    ? postReceiptChequeToJV(row, clearedDate, bankCode)
    : postChequeToJV(row, clearedDate, bankCode));

  const saveContact = (rec) => {
    const dup = findContactByKey(contactList, rec.customerId, rec.id ?? null);
    if (dup) {
      window.alert(`contact_ID "${rec.customerId}" ซ้ำกับ ${dup.name}`);
      return null;
    }
    if (rec.id) {
      setContactList(contactList.map((c) => (c.id === rec.id ? rec : c)));
      return rec;
    }
    const created = { ...rec, id: String(Date.now()) };
    setContactList([created, ...contactList]);
    return created;
  };
  // Rows whose contact_ID already exists (or repeats earlier in the same file) are skipped.
  const importContacts = (recs) => {
    const stamp = Date.now();
    const used = new Set(contactList.map((c) => contactKey(c.customerId)).filter(Boolean));
    const created = [];
    let skipped = 0;
    recs.forEach((r, i) => {
      const key = contactKey(r.customerId);
      if (key) {
        if (used.has(key)) { skipped++; return; }
        used.add(key);
      }
      created.push({ ...r, customerId: String(r.customerId ?? '').trim(), id: `${stamp}-${i}` });
    });
    setContactList((prev) => [...created, ...prev]);
    return { added: created.length, skipped };
  };
  const deleteContact = (id) => {
    if (!window.confirm('ลบรายชื่อนี้ใช่หรือไม่?')) return;
    setContactList(contactList.filter((c) => c.id !== id));
  };
  // Item code settings: category list and sub-category list (independent of each other)
  const [productCategories, setProductCategories] = usePersistentState('productCategories', [
    { code: 'EL', name: 'Electronics' },
    { code: 'OF', name: 'Office Supplies' },
  ]);
  const [productSubCategories, setProductSubCategories] = usePersistentState('productSubCategories', [
    { code: 'CP', name: 'Computers' },
    { code: 'AC', name: 'Accessories' },
    { code: 'DS', name: 'Displays & Storage' },
    { code: 'BG', name: 'Bags' },
  ]);

  const saveProduct = (rec) => {
    setProducts((prev) => {
      if (rec.id) return prev.map((p) => (p.id === rec.id ? rec : p));
      return [{ ...rec, id: String(Date.now()) }, ...prev];
    });
  };
  // Bulk import: one state update with unique ids, so rows are not treated as edits
  const importProducts = (recs) => {
    const stamp = Date.now();
    const created = recs.map((r, i) => ({ ...r, id: `${stamp}-${i}` }));
    setProducts((prev) => [...created, ...prev]);
    return created.length;
  };
  const [detailProductId, setDetailProductId] = useState(null);

  // QR code scan: the QR links to /?product=CODE, which opens that product's detail page.
  const [qrProductCode] = useState(() => new URLSearchParams(window.location.search).get('product'));
  const qrHandled = useRef(false);
  useEffect(() => {
    if (!qrProductCode || qrHandled.current) return;
    const found = products.find((p) => String(p.code) === String(qrProductCode));
    if (!found) return; // wait until products are loaded
    qrHandled.current = true;
    setDetailProductId(found.id);
    setView('product_detail');
  }, [products, qrProductCode]);

  const deleteProduct = (id) => {
    if (!window.confirm('ลบสินค้านี้ใช่หรือไม่? (ใบขายเดิมจะยังคงแสดงชื่อสินค้าเดิม)')) return;
    setProducts(products.filter((p) => p.id !== id));
  };

  // Quotations
  const [quotations, setQuotations] = usePersistentState('quotations', [
    {
      id: 1, no: 'QT00001', qtdate: '2025-01-10', validUntil: '2025-02-10',
      customerId: '1', customerName: 'บริษัท เอบีซี จำกัด', customerTaxId: '0105555000123',
      customerAddress: '123 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110',
      salespersonId: '1', salespersonName: 'สมชาย ใจดี',
      useVat: true, vatType: 'exclusive',
      discountType: 'amount', discountInput: 0, discountAmount: 0,
      projectName: 'โครงการทดสอบ', paymentTerms: 'เครดิต 30 วัน', note: '', status: 'accepted',
      items: [
        { productId: '1', productName: 'คอมพิวเตอร์โน้ตบุ๊ก ดีลักซ์', productCode: 'P001', unit: 'เครื่อง', description: '', qty: 2, unitPrice: 35000, amount: 70000 },
        { productId: '2', productName: 'เมาส์ไร้สาย ergonomic', productCode: 'P002', unit: 'ชิ้น', description: '', qty: 5, unitPrice: 850, amount: 4250 },
      ],
      subtotal: 74250, vat: 5197.5, total: 79447.5,
    },
  ]);
  const [editingQT, setEditingQT] = useState(null);

  // Number for a NEW document. Auto: the running number. Manual: the number the user typed, which must be
  // filled in and not used by another document of the same type. Returns the number, or null after a warning
  // (the caller then stops and the form stays open).
  const pickNewDocNo = (key, prefix, list, typed, startAt = 1) => {
    if (docNumberMode(company, key) !== 'manual') return nextDocNo(prefix, list, startAt);
    const no = normalizeDocNo(typed);
    if (!no) {
      window.alert('กรุณาใส่เลขที่เอกสาร (Please enter the document number)');
      return null;
    }
    if (list.some((x) => normalizeDocNo(x.no) === no)) {
      window.alert(`เลขที่เอกสาร ${no} มีอยู่แล้ว กรุณาใช้เลขอื่น (Document number ${no} already exists)`);
      return null;
    }
    return no;
  };

  const saveQuotation = ({ manualNo, ...form }) => {
    if (editingQT) {
      // Keep the invoice link (invoiceNo) so a converted quotation still shows Converted and can be reset after editing.
      setQuotations(quotations.map((q) => (q.id === editingQT.id ? { ...form, id: q.id, no: q.no, invoiceNo: q.invoiceNo || '', soNo: q.soNo || '' } : q)));
    } else {
      const no = pickNewDocNo('quotation', docPrefix(company, 'quotation'), quotations, manualNo, docStartNumber(company, 'quotation'));
      if (!no) return false;
      setQuotations([{ ...form, id: Date.now(), no }, ...quotations]);
    }
    setEditingQT(null);
    setView('quotations');
  };

  const deleteQuotation = (id) => {
    if (!window.confirm('ลบใบเสนอราคานี้ใช่หรือไม่?')) return;
    setQuotations(quotations.filter((q) => q.id !== id));
  };

  // Invoices and receipts
  const [invoices, setInvoices] = usePersistentState('invoices', []);
  const [receipts, setReceipts] = usePersistentState('receipts', []);
  // Cheques saved from Create Receipt (receipts with method cheque), shaped like register rows.
  const chequeRegisterRows = [
    ...incomeReceipts,
    ...receipts.filter((rc) => rc.method === 'cheque').map((rc) => ({
      id: `rc-${rc.id}`,
      method: 'cheque',
      fromReceipt: true,
      receiptId: rc.id,
      no: rc.no,
      date: rc.rcdate,
      contactName: rc.customerName,
      chequeNo: rc.chequeNo,
      chequeBank: rc.chequeBank,
      chequeDate: rc.chequeDate,
      amount: rc.receivedAmount ?? rc.total,
      type: rc.type,
      clearJvNo: rc.clearJvNo,
      chequeClearedDate: rc.chequeClearedDate,
    })),
  ];
  const [editingINV, setEditingINV] = useState(null);
  const [editingRC, setEditingRC] = useState(null);

  // Quotation -> invoice: opens the invoice form prefilled from the quotation.
  // Nothing is saved until the user saves the form (see saveInvoice).
  const [convertingQT, setConvertingQT] = useState(null);
  const convertQuotationToInvoice = (qt) => {
    if (qt.invoiceNo) return window.alert(`ใบเสนอราคานี้แปลงเป็นใบแจ้งหนี้แล้ว (${qt.invoiceNo})`);
    setConvertingQT(qt);
    setView('invoice_form');
  };

  const invoiceDraftFromQuotation = (qt) => ({
    customerId: qt.customerId || '',
    invdate: formatDate(new Date()),
    dueDate: '',
    salespersonId: qt.salespersonId || '',
    projectName: qt.projectName || '',
    paymentTerms: qt.paymentTerms || '',
    note: qt.note || '',
    useVat: qt.useVat !== false,
    vatType: qt.vatType || 'exclusive',
    discountType: qt.discountType || 'amount',
    discountInput: qt.discountInput || 0,
    items: (qt.items || []).map((it) => ({ ...it })),
  });

  // Saves a new invoice. If it came from a quotation, links the quotation to it.
  const [editingInvoice, setEditingInvoice] = useState(null);
  const saveInvoice = ({ manualNo, ...form }) => {
    if (editingInvoice) {
      // Edit: keep id, number, quotation link, status and receipt link of the existing invoice.
      setInvoices(invoices.map((x) => (x.id === editingInvoice.id ? { ...x, ...form } : x)));
      setEditingInvoice(null);
      setView('invoices');
      return;
    }
    const no = pickNewDocNo('invoice', docPrefix(company, 'invoice'), invoices, manualNo, docStartNumber(company, 'invoice'));
    if (!no) return false;
    const qt = convertingQT;
    const inv = {
      ...form,
      id: Date.now(),
      no,
      quotationNo: qt ? qt.no : '',
      status: 'unpaid',
      receiptNo: '',
    };
    setInvoices([inv, ...invoices]);
    if (qt) {
      setQuotations(quotations.map((q) => (q.id === qt.id ? { ...q, invoiceNo: inv.no } : q)));
    }
    setConvertingQT(null);
    setView('invoices');
  };

  const cancelInvoiceForm = () => {
    const fromQT = convertingQT;
    setConvertingQT(null);
    if (editingInvoice) {
      setEditingInvoice(null);
      return setView('invoices');
    }
    setView(fromQT ? 'quotations' : 'invoices');
  };

  // Invoice -> receipt: the receipt takes the invoice amount and the invoice is marked paid.
  // opts comes from the Create Receipt form (date, method, note). Without opts (button on the invoice list) it asks for confirmation.
  const createReceipt = (inv, opts) => {
    if (inv.status === 'paid') return window.alert(`ใบแจ้งหนี้นี้ออกใบเสร็จแล้ว (${inv.receiptNo})`);
    if (!opts && !window.confirm(`ออกใบเสร็จรับเงินจากใบแจ้งหนี้ ${inv.no} ใช่หรือไม่?`)) return;
    const no = pickNewDocNo('receipt', docPrefix(company, 'receipt'), receipts, opts?.manualNo, docStartNumber(company, 'receipt'));
    if (!no) return false;
    const rc = {
      id: Date.now(),
      no,
      rcdate: opts?.rcdate || formatDate(new Date()),
      method: opts?.method || 'cash',
      invoiceNo: inv.no,
      customerName: inv.customerName,
      customerTaxId: inv.customerTaxId,
      customerAddress: inv.customerAddress,
      useVat: inv.useVat,
      discountAmount: inv.discountAmount,
      items: (inv.items || []).map((it) => ({ ...it })),
      subtotal: inv.subtotal,
      vat: inv.vat,
      total: inv.total,
      note: opts?.note || '',
      receivedAmount: opts?.receivedAmount ?? inv.total,
      deductions: opts?.deductions || [],
      accountCode: opts?.accountCode || '',
      accountName: opts?.accountName || '',
      chequeNo: opts?.chequeNo || '',
      chequeBank: opts?.chequeBank || '',
      chequeDate: opts?.chequeDate || '',
    };
    setReceipts([rc, ...receipts]);
    setInvoices(invoices.map((x) => (x.id === inv.id ? { ...x, status: 'paid', receiptNo: rc.no } : x)));
    setView('receipts');
  };

  // Invoice -> JV: builds the sales entry (Dr receivable, Cr sales and output VAT) and stages it
  // through addJournalEntry, so it lands in Virtual Journals first (VJ) and is posted to Journals from there.
  // The invoice keeps the entry number and the button shows "Posted to JV".
  // The user reviews the lines in PostJVModal first; `edited` holds the confirmed date, description and lines.
  const postInvoiceToJV = (inv, edited) => {
    if (!inv || inv.jvNo) return;
    const lines = edited?.lines || buildSalesJournalLines({ ...inv, discount: inv.discountAmount }, accounts);
    const entry = addJournalEntry({
      id: Date.now(),
      date: edited?.date || inv.invdate,
      ref: inv.no,
      description: edited?.description || `ขายให้ ${inv.customerName}`,
      lines,
    });
    setInvoices(invoices.map((x) => (x.id === inv.id ? { ...x, jvNo: entry.no } : x)));
  };

  // Receipt -> JV: payment entry (Dr cash/bank and deductions, Cr receivable), staged as a VJ like invoices.
  const postReceiptToJV = (rc, edited) => {
    if (!rc || rc.jvNo) return;
    const entry = addJournalEntry({
      id: Date.now(),
      date: edited?.date || rc.rcdate,
      ref: rc.no,
      description: edited?.description || `รับชำระจาก ${rc.customerName}`,
      lines: edited?.lines || buildReceiptJournalLines(rc, chartOfAccounts),
    });
    setReceipts(receipts.map((x) => (x.id === rc.id ? { ...x, jvNo: entry.no } : x)));
  };

  // Invoice -> receipt: opens the receipt form with this invoice preselected. Nothing is saved until Save.
  const [convertingINV, setConvertingINV] = useState(null);
  const convertInvoiceToReceipt = (inv) => {
    if (inv.status === 'paid') return window.alert(`ใบแจ้งหนี้นี้ออกใบเสร็จแล้ว (${inv.receiptNo})`);
    setConvertingINV(inv);
    setView('receipt_form');
  };
  // Receipt edit: change the payment date, method and note of an existing receipt.
  const [editingReceiptRec, setEditingReceiptRec] = useState(null);
  const editReceipt = (rc) => {
    setEditingReceiptRec(rc);
    setView('receipt_form');
  };
  const saveReceipt = (inv, opts) => {
    if (editingReceiptRec) {
      const id = editingReceiptRec.id;
      setReceipts(receipts.map((r) => (r.id === id ? {
        ...r,
        rcdate: opts.rcdate,
        method: opts.method,
        note: opts.note,
        receivedAmount: opts.receivedAmount,
        deductions: opts.deductions,
        accountCode: opts.accountCode,
        accountName: opts.accountName,
        chequeNo: opts.chequeNo || '',
        chequeBank: opts.chequeBank || '',
        chequeDate: opts.chequeDate || '',
      } : r)));
      setEditingReceiptRec(null);
      return setView('receipts');
    }
    if (createReceipt(inv, opts) === false) return;
    setConvertingINV(null);
  };
  const cancelReceiptForm = () => {
    const fromINV = convertingINV;
    setConvertingINV(null);
    setEditingReceiptRec(null);
    setView(fromINV ? 'invoices' : 'receipts');
  };

  const deleteInvoice = (id) => {
    const inv = invoices.find((x) => x.id === id);
    if (!inv) return;
    if (inv.status === 'paid') return window.alert('ลบไม่ได้: ออกใบเสร็จแล้ว');
    if (!window.confirm('ลบใบแจ้งหนี้นี้ใช่หรือไม่?')) return;
    setInvoices(invoices.filter((x) => x.id !== id));
    // Unlink the quotation so it can be converted again.
    setQuotations(quotations.map((q) => (q.invoiceNo === inv.no ? { ...q, invoiceNo: '' } : q)));
  };

  // Revert a quotation -> invoice conversion: removes the invoice and clears the quotation's link.
  // Paid invoices cannot be reverted (delete the receipt first).
  const revertConversion = (inv) => {
    if (!inv) return;
    if (inv.status === 'paid') return window.alert(`ยกเลิกการแปลงไม่ได้: ออกใบเสร็จแล้ว (${inv.receiptNo})`);
    if (!window.confirm(`ยกเลิกการแปลงเป็นใบแจ้งหนี้ ${inv.no} ใช่หรือไม่? ใบแจ้งหนี้นี้จะถูกลบ และใบเสนอราคาจะกลับไปแปลงใหม่ได้`)) return;
    setInvoices(invoices.filter((x) => x.id !== inv.id));
    setQuotations(quotations.map((q) => (q.invoiceNo === inv.no || (inv.quotationNo && q.no === inv.quotationNo)
      ? { ...q, invoiceNo: '' }
      : q)));
  };
  const revertQuotationConversion = (qt) => {
    if (!qt?.invoiceNo) return;
    const inv = invoices.find((x) => x.no === qt.invoiceNo);
    if (inv) return revertConversion(inv);
    // The linked invoice no longer exists: just clear the stale link so the quotation shows "Convert to Invoice" again.
    if (!window.confirm(`ใบแจ้งหนี้ ${qt.invoiceNo} ไม่พบแล้ว ต้องการล้างการเชื่อมโยงใบเสนอราคา ${qt.no} ใช่หรือไม่?`)) return;
    setQuotations(quotations.map((q) => (q.id === qt.id ? { ...q, invoiceNo: '' } : q)));
  };

  // Invoice reset: deletes the receipt of a paid invoice; the invoice goes back to unpaid.
  const resetReceipt = (inv) => {
    if (!inv || inv.status !== 'paid') return;
    if (!window.confirm(`ยกเลิกใบเสร็จ ${inv.receiptNo} ใช่หรือไม่? ใบเสร็จจะถูกลบ และใบแจ้งหนี้ ${inv.no} จะกลับไปเป็นยังไม่ชำระ`)) return;
    setReceipts(receipts.filter((r) => r.no !== inv.receiptNo));
    setInvoices(invoices.map((x) => (x.id === inv.id ? { ...x, status: 'unpaid', receiptNo: '' } : x)));
  };

  const deleteReceipt = (id) => {
    const rc = receipts.find((x) => x.id === id);
    if (!rc) return;
    if (!window.confirm('ลบใบเสร็จรับเงินนี้ใช่หรือไม่? ใบแจ้งหนี้จะกลับไปเป็นยังไม่ชำระ')) return;
    setReceipts(receipts.filter((x) => x.id !== id));
    setInvoices(invoices.map((x) => (x.no === rc.invoiceNo ? { ...x, status: 'unpaid', receiptNo: '' } : x)));
  };

  const [deliveryNotes, setDeliveryNotes] = usePersistentState('deliveryNotes', [
    {
      id: 1, no: 'DN00001', dndate: '2025-01-18', customerName: 'บริษัท เอบีซี จำกัด',
      soNo: 'SO00001', status: 'confirmed',
      items: [
        { productName: 'คอมพิวเตอร์โน้ตบุ๊ก ดีลักซ์', unit: 'เครื่อง', qty: 2 },
        { productName: 'เมาส์ไร้สาย ergonomic', unit: 'ชิ้น', qty: 5 },
      ],
    },
  ]);

  // Credit / debit notes (ใบลดหนี้ / ใบเพิ่มหนี้)
  const [creditDebitNotes, setCreditDebitNotes] = usePersistentState('creditDebitNotes', []);
  const [editingCDN, setEditingCDN] = useState(null);
  const [newCDNType, setNewCDNType] = useState('credit');
  const saveCreditDebitNote = ({ manualNo, ...draft }) => {
    const type = draft.type === 'debit' ? 'debit' : 'credit';
    const rec = { ...draft, type };
    if (editingCDN) {
      setCreditDebitNotes(creditDebitNotes.map((n) => (n.id === editingCDN.id ? { ...editingCDN, ...rec } : n)));
    } else {
      const cdnKey = type === 'debit' ? 'debitNote' : 'creditNote';
      const prefix = docPrefix(company, cdnKey);
      const sameType = creditDebitNotes.filter((n) => n.type === type);
      const no = pickNewDocNo(cdnKey, prefix, sameType, manualNo, docStartNumber(company, cdnKey));
      if (!no) return;
      setCreditDebitNotes([{ ...rec, id: Date.now(), no, createdAt: new Date().toISOString() }, ...creditDebitNotes]);
    }
    setEditingCDN(null);
    setView('credit_debit_notes');
  };

  // Chart of accounts and journal entries
  const [accounts, setAccounts] = usePersistentState('accounts', STANDARD_COA);
  const [journals, setJournals] = usePersistentState('journals', []);
  // Account payables: one bill per posted JV that came from a PO receipt (entry.payable).
  const [apBills, setApBills] = usePersistentState('accountPayables', []);
  // Default credit term: when no due date is given, due = bill date + 30 days.
  const DEFAULT_CREDIT_DAYS = 30;
  const addDaysISO = (iso, days) => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? new Date(`${iso}T00:00:00`) : new Date();
    base.setDate(base.getDate() + days);
    const pad = (n) => String(n).padStart(2, '0');
    return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`;
  };
  const createPayables = (entries) => {
    const fresh = entries
      .filter((e) => e.payable && e.no && !apBills.some((b) => b.jvNo === e.no))
      .map((e) => ({
        id: `ap-${e.no}`, jvNo: e.no, billNo: e.no, billDate: e.date || '',
        dueDate: addDaysISO(e.date, DEFAULT_CREDIT_DAYS),
        poNo: e.payable.poNo || '', supplierId: e.payable.vendorId || '', supplierName: e.payable.vendorName || '',
        amount: Number(e.payable.amount) || 0, balance: Number(e.payable.amount) || 0,
        vat: Number(e.payable.vat) || 0,
      }));
    if (fresh.length) setApBills([...fresh, ...apBills]);
  };
  // Virtual journal mode (as in biz-flow): new entries are staged as VJ until posted to the real journal (JV).
  const [virtualJournalEnabled, setVirtualJournalEnabled] = usePersistentState('virtualJournalEnabled', true);
  // Entries saved before this flag existed count as posted.
  const postedJournals = useMemo(() => journals.filter((j) => j.posted !== false), [journals]);
  const virtualJournals = useMemo(() => journals.filter((j) => j.posted === false), [journals]);
  // Badge colour for pending VJs by age: red = all older than 10 days, yellow = all within 10 days, orange = mixed.
  const vjBadgeColor = useMemo(() => {
    const now = Date.now();
    const createdMs = (j) => {
      if (j.createdAt) return Date.parse(j.createdAt);
      if (typeof j.id === 'number' && j.id > 1e12) return j.id; // saved by the form: id is Date.now()
      return Date.parse(j.date);
    };
    let old = 0;
    let recent = 0;
    virtualJournals.forEach((j) => {
      const ms = createdMs(j);
      if (Number.isNaN(ms)) return;
      if ((now - ms) / 86400000 > 10) old += 1; else recent += 1;
    });
    if (old > 0 && recent > 0) return { background: '#f97316', color: '#fff' };
    if (old > 0) return { background: '#dc2626', color: '#fff' };
    return { background: '#facc15', color: '#422006' };
  }, [virtualJournals]);
  const addJournalEntry = (je) => {
    if (virtualJournalEnabled) {
      const entry = { ...je, no: nextDocNo('VJ', journals), posted: false, createdAt: new Date().toISOString() };
      setJournals((prev) => [entry, ...prev]);
      return entry;
    }
    const entry = { ...je, no: nextDocNo('JV', journals), posted: true, postedAt: new Date().toISOString() };
    setJournals((prev) => [entry, ...prev]);
    createPayables([entry]);
    return entry;
  };
  const [showJournalForm, setShowJournalForm] = useState(false);
  useEffect(() => { setShowJournalForm(false); setSelectedVJ([]); }, [view]);
  const [journalNotice, setJournalNotice] = useState(null);
  const saveOcrJournal = (je) => {
    const entry = addJournalEntry(je);
    const target = entry.posted ? 'journals' : 'virtual_journals';
    setJournalNotice({
      view: target,
      text: entry.posted
        ? `บันทึกรายการ ${entry.no} ลงสมุดรายวัน (Journals) จาก AI-OCR แล้ว`
        : `บันทึกรายการ ${entry.no} จาก AI-OCR เป็นสมุดรายวันเสมือนแล้ว กด Post เพื่อลงสมุดรายวัน`,
    });
    setView(target);
    return entry;
  };
  const saveManualJournal = (je) => {
    const entry = addJournalEntry(je);
    const target = entry.posted ? 'journals' : 'virtual_journals';
    setJournalNotice({
      view: target,
      text: entry.posted
        ? `บันทึกรายการ ${entry.no} ลงสมุดรายวัน (Journals) แล้ว`
        : `บันทึกรายการ ${entry.no} เป็นสมุดรายวันเสมือนแล้ว กด Post เพื่อลงสมุดรายวัน`,
    });
    setShowJournalForm(false);
    setView(target);
  };
  // Reverse Entry: records the opposite entry as a new posted JV. The original entry is not changed.
  const reverseJournalEntry = (entry) => {
    const no = nextDocNo('JV', journals);
    const now = new Date().toISOString();
    setJournals((prev) => [{ ...entry, no, posted: true, postedAt: now, createdAt: now }, ...prev]);
    setJournalNotice({ view: 'journals', text: `กลับรายการเรียบร้อย บันทึกเป็น ${no} (กลับรายการ ${entry.reversalOf})` });
  };
  const createJournalButton = (
    <button className="btn btn-primary" onClick={() => setShowJournalForm(true)}>{t('+ Create Journal')}</button>
  );
  const postVirtualJournal = (je) => {
    if (je.posted !== false) return;
    if (!window.confirm(`โพสต์รายการ ${je.no} ไปที่สมุดรายวัน (Journals) ใช่หรือไม่?`)) return;
    const no = nextDocNo('JV', journals);
    setJournals((prev) => prev.map((j) => (j.id === je.id ? { ...j, no, posted: true, postedAt: new Date().toISOString() } : j)));
    createPayables([{ ...je, no }]);
  };
  // Multi-select on Virtual Journals: post many balanced entries at once, numbering them in sequence.
  const [selectedVJ, setSelectedVJ] = useState([]);
  const toggleSelectVJ = (je) =>
    setSelectedVJ((prev) => (prev.includes(je.id) ? prev.filter((id) => id !== je.id) : [...prev, je.id]));
  const toggleSelectAllVJ = (list) =>
    setSelectedVJ((prev) => {
      const ids = list.map((j) => j.id);
      const allOn = ids.every((id) => prev.includes(id));
      return allOn ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])];
    });
  const postSelectedVirtualJournals = () => {
    const isBalancedEntry = (j) => Math.abs(j.lines.reduce((s, l) => s + Number(l.debit || 0), 0) - j.lines.reduce((s, l) => s + Number(l.credit || 0), 0)) < 0.005;
    const targets = virtualJournals.filter((j) => selectedVJ.includes(j.id) && isBalancedEntry(j));
    if (targets.length === 0) return;
    if (!window.confirm(`โพสต์ ${targets.length} รายการที่เลือกไปที่สมุดรายวัน (Journals) ใช่หรือไม่?`)) return;
    const now = new Date().toISOString();
    let pool = journals;
    const numbers = {};
    targets.forEach((je) => {
      const no = nextDocNo('JV', pool);
      numbers[je.id] = no;
      pool = [...pool, { no }];
    });
    setJournals((prev) => prev.map((j) => (numbers[j.id] ? { ...j, no: numbers[j.id], posted: true, postedAt: now } : j)));
    createPayables(targets.map((je) => ({ ...je, no: numbers[je.id] })));
    setSelectedVJ([]);
    setJournalNotice({ view: 'journals', text: `โพสต์ ${targets.length} รายการลงสมุดรายวัน (Journals) แล้ว` });
    setView('journals');
  };
  // Save edits made on a virtual journal entry (description and lines). Posted entries are not changed.
  const updateVirtualJournal = (je, changes) => {
    if (je.posted !== false) return;
    setJournals((prev) => prev.map((j) => (j.id === je.id ? { ...j, ...changes, updatedAt: new Date().toISOString() } : j)));
    setJournalNotice({ view: 'virtual_journals', text: `แก้ไขรายการ ${je.no} แล้ว` });
  };
  const deleteVirtualJournal = (je) => {
    if (je.posted !== false) return;
    if (!window.confirm(`ลบรายการ ${je.no} จากสมุดรายวันเสมือนใช่หรือไม่?`)) return;
    setJournals((prev) => prev.filter((j) => j.id !== je.id));
    // If this VJ came from an invoice, clear the invoice's link so it can be posted again.
    setInvoices((prev) => prev.map((x) => (x.jvNo === je.no ? { ...x, jvNo: '' } : x)));
    setReceipts((prev) => prev.map((x) => (x.jvNo === je.no ? { ...x, jvNo: '' } : x)));
  };
  const [currencies, setCurrencies] = usePersistentState('currencies', DEFAULT_CURRENCIES);
  const [users, setUsers] = usePersistentState('users', DEFAULT_USERS);
  const { user: currentUser, can } = useAuth();
  const [stockMovements, setStockMovements] = usePersistentState('stockMovements', []);

  // Budget year data: records dated inside the budget year's 12 months.
  const budgetYearSetters = {
    salesOrders: setSalesOrders,
    quotations: setQuotations,
    invoices: setInvoices,
    receipts: setReceipts,
    deliveryNotes: setDeliveryNotes,
    creditDebitNotes: setCreditDebitNotes,
    purchaseOrders: setPurchaseOrders,
    apBills: setApBills,
    journals: setJournals,
    stockMovements: setStockMovements,
  };
  const budgetYearLists = {
    salesOrders, quotations, invoices, receipts, deliveryNotes, creditDebitNotes,
    purchaseOrders, apBills, journals, stockMovements,
  };
  // Number of records per collection inside the budget year.
  const countBudgetYearRecords = (budget) => {
    const range = budgetYearRange(budget.year, budget.startMonth);
    return Object.fromEntries(Object.entries(BUDGET_DATE_FIELDS).map(([name, field]) => [
      name,
      budgetYearLists[name].filter((r) => isInBudgetYear(r, field, range)).length,
    ]));
  };
  // Deletes every dated record inside the budget year. Master data (products, contacts, accounts) is kept.
  const resetBudgetYearData = (budget) => {
    const range = budgetYearRange(budget.year, budget.startMonth);
    Object.entries(BUDGET_DATE_FIELDS).forEach(([name, field]) => {
      budgetYearSetters[name](budgetYearLists[name].filter((r) => !isInBudgetYear(r, field, range)));
    });
  };

  const dashboardData = useMemo(
    () => ({ invoices, receipts, salesOrders, deliveryNotes, stockMovements, products }),
    [invoices, receipts, salesOrders, deliveryNotes, stockMovements, products],
  );
  const addAccount = (acc) => setAccounts((prev) => withParents([...prev, acc]));
  // Parents and header flags are always recalculated, so older saved records get them too.
  const chartOfAccounts = useMemo(() => withParents(accounts), [accounts]);

  // Current editing sales order
  const [editingSO, setEditingSO] = useState(null);
  const [newSO, setNewSO] = useState({
    customerId: '', sodate: formatDate(new Date()), expectedDate: '',
    salespersonId: '', useVat: true, vatType: 'exclusive',
    discountType: 'amount', discount: 0, discountPercent: 0,
    projectName: '', referenceDoc: '', paymentTerms: '', note: '',
    items: [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 }],
  });

  const computeTotals = (items, discountType, discount, discountPercent, useVat, vatType) => {
    const subtotal = items.reduce((sum, it) => sum + Number(it.amount || 0), 0);
    let discountAmount = Number(discount || 0);
    let discountPct = Number(discountPercent || 0);
    if (discountType === 'percent') {
      discountPct = Number(discount || 0);
      discountAmount = (subtotal * discountPct / 100);
    }
    discountAmount = Math.max(0, Math.min(discountAmount, subtotal));
    const after = subtotal - discountAmount;
    let vat = 0;
    let total = after;
    if (useVat) {
      if (vatType === 'inclusive') {
        vat = (after * VAT_RATE) / (1 + VAT_RATE);
        total = after;
      } else {
        vat = after * VAT_RATE;
        total = after + vat;
      }
    }
    return { subtotal, discount: discountAmount, discountPercent: discountPct, vat, total };
  };

  const handleSOChange = (field, value) => {
    setNewSO({ ...newSO, [field]: value });
    recomputeNewSO();
  };

  const handleItemChange = (index, field, value) => {
    const items = [...newSO.items];
    items[index][field] = value;
    if (field === 'qty' || field === 'unitPrice') {
      items[index].amount = Number(items[index].qty || 0) * Number(items[index].unitPrice || 0);
    }
    if (field === 'productId') {
      const p = products.find((x) => x.id === value);
      if (p) {
        items[index].productName = p.name;
        items[index].productCode = p.code;
        items[index].unit = p.unit;
        items[index].unitPrice = p.price;
        items[index].description = p.name;
        items[index].amount = Number(items[index].qty || 0) * p.price;
      }
    }
    setNewSO({ ...newSO, items });
    recomputeNewSO();
  };

  const recomputeNewSO = useCallback(() => {
    const { subtotal, discount, discountPercent, vat, total } = computeTotals(
      newSO.items, newSO.discountType, newSO.discount, newSO.discountPercent, newSO.useVat, newSO.vatType,
    );
    setNewSO((prev) => ({ ...prev, subtotal, discount, discountPercent, vat, total }));
  }, [newSO.items, newSO.discountType, newSO.discount, newSO.discountPercent, newSO.useVat, newSO.vatType]);

  const addItem = () => {
    setNewSO((prev) => ({
      ...prev,
      items: [...prev.items, { productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 }],
    }));
  };

  const removeItem = (index) => {
    if (newSO.items.length === 1) return;
    setNewSO((prev) => {
      const items = prev.items.filter((_, i) => i !== index);
      return { ...prev, items };
    });
    recomputeNewSO();
  };

  // Quotation -> sales order: pre-fills the sales order form from the quotation.
  // Nothing is saved until the user saves the form (see saveSalesOrder).
  const [convertingSOQT, setConvertingSOQT] = useState(null);
  const convertQuotationToSalesOrder = (qt) => {
    if (qt.soNo) return window.alert(`ใบเสนอราคานี้สร้างใบสั่งขายแล้ว (${qt.soNo})`);
    const isPercent = qt.discountType === 'percent';
    setNewSO({
      customerId: qt.customerId || '',
      sodate: formatDate(new Date()),
      expectedDate: '',
      salespersonId: qt.salespersonId || '',
      useVat: qt.useVat !== false,
      vatType: qt.vatType || 'exclusive',
      discountType: qt.discountType || 'amount',
      discount: isPercent ? 0 : Number(qt.discountInput || 0),
      discountPercent: isPercent ? Number(qt.discountInput || 0) : 0,
      projectName: qt.projectName || '',
      referenceDoc: qt.no,
      paymentTerms: qt.paymentTerms || '',
      note: qt.note || '',
      items: (qt.items || []).map((it) => ({ ...it })),
    });
    setEditingSO(null);
    setConvertingSOQT(qt);
    setView('sales_order_form');
  };
  const cancelSalesOrderForm = () => {
    const fromQT = convertingSOQT;
    setConvertingSOQT(null);
    if (fromQT) {
      setNewSO({
        customerId: '', sodate: formatDate(new Date()), expectedDate: '',
        salespersonId: '', useVat: true, vatType: 'exclusive',
        discountType: 'amount', discount: 0, discountPercent: 0,
        projectName: '', referenceDoc: '', paymentTerms: '', note: '',
        items: [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 }],
      });
    }
    setView(fromQT ? 'quotations' : 'sales_orders');
  };

  const saveSalesOrder = () => {
    const { subtotal, discount, discountPercent, vat, total } = computeTotals(
      newSO.items, newSO.discountType, newSO.discount, newSO.discountPercent, newSO.useVat, newSO.vatType,
    );
    const customer = customers.find((c) => c.id === newSO.customerId);
    const salesperson = employees.find((e) => e.id === newSO.salespersonId);
    const qt = editingSO ? null : convertingSOQT;
    const no = pickNewDocNo('salesOrder', docPrefix(company, 'salesOrder'), salesOrders, newSO.manualNo, docStartNumber(company, 'salesOrder'));
    if (!no) return;
    const so = {
      id: Date.now(),
      no,
      quotationNo: qt ? qt.no : '',
      sodate: newSO.sodate,
      expectedDate: newSO.expectedDate,
      customerId: newSO.customerId,
      customerName: customer ? customer.name : '',
      customerTaxId: customer ? customer.taxId : '',
      customerAddress: customer ? customer.address : '',
      salespersonId: newSO.salespersonId,
      salespersonName: salesperson ? salesperson.name : '',
      useVat: newSO.useVat,
      vatType: newSO.vatType,
      discountType: newSO.discountType,
      projectName: newSO.projectName,
      referenceDoc: newSO.referenceDoc,
      paymentTerms: newSO.paymentTerms,
      note: newSO.note,
      items: newSO.items.filter((it) => it.productName || it.productId || it.qty),
      subtotal, discount, vat, total, status: 'confirmed',
    };
    setSalesOrders([so, ...salesOrders]);
    if (qt) {
      setQuotations(quotations.map((q) => (q.id === qt.id ? { ...q, soNo: so.no } : q)));
    }
    setConvertingSOQT(null);
    setView('sales_orders');
    setNewSO({
      customerId: '', sodate: formatDate(new Date()), expectedDate: '',
      salespersonId: '', useVat: true, vatType: 'exclusive',
      discountType: 'amount', discount: 0, discountPercent: 0,
      projectName: '', referenceDoc: '', paymentTerms: '', note: '',
      items: [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 }],
    });
  };

  // Shopee import: each edited order becomes a confirmed Sales Order with its own SO number.
  const importShopeeOrders = (orders) => {
    const list = [...salesOrders];
    const created = orders.map((o, i) => {
      const items = o.items.map((it) => {
        const qty = Number(it.qty) || 0;
        const unitPrice = Number(it.unitPrice) || 0;
        return { productId: '', productName: it.productName, productCode: it.productCode || '', unit: '', description: '', qty, unitPrice, amount: qty * unitPrice };
      });
      const vatType = o.pricesIncludeVat === false ? 'exclusive' : 'inclusive';
      const { subtotal, discount, vat, total } = computeTotals(items, 'amount', 0, 0, true, vatType);
      const so = {
        id: Date.now() + i,
        no: nextDocNo(docPrefix(company, 'salesOrder'), list, docStartNumber(company, 'salesOrder')),
        quotationNo: '',
        sodate: o.sodate,
        expectedDate: '',
        customerId: '',
        customerName: o.customerName || '',
        customerTaxId: '',
        customerAddress: o.customerAddress || '',
        salespersonId: '',
        salespersonName: '',
        useVat: true,
        vatType,
        discountType: 'amount',
        projectName: '',
        referenceDoc: o.shopeeOrderNo,
        paymentTerms: o.channel === '365' ? '365' : 'Shopee',
        note: o.note || [`Shopee ${o.shopeeOrderNo}`, o.customerPhone ? `โทร ${o.customerPhone}` : ''].filter(Boolean).join(' · '),
        items,
        subtotal, discount, vat, total,
        status: 'confirmed',
        source: o.channel === '365' ? '365' : 'shopee',
      };
      list.push(so);
      return so;
    });
    setSalesOrders([...created, ...salesOrders]);
    return created.length;
  };

  const deleteSalesOrder = (id) => {
    if (!window.confirm('ลบใบสั่งขายนี้ใช่หรือไม่?')) return;
    const so = salesOrders.find((s) => s.id === id);
    setSalesOrders(salesOrders.filter((so) => so.id !== id));
    // Clear the quotation link so it can create a sales order again.
    if (so) setQuotations(quotations.map((q) => (q.soNo === so.no ? { ...q, soNo: '' } : q)));
  };

  const postSalesOrder = (so) => {
    if (so.posted) return;
    if (!window.confirm(`ลงบัญชีใบสั่งขาย ${so.no} ไปที่สมุดรายวันใช่หรือไม่?`)) return;
    let lines;
    try {
      lines = buildSalesJournalLines(so, accounts);
    } catch (err) {
      return window.alert(err.message);
    }
    addJournalEntry({
      id: Date.now(),
      date: so.sodate,
      ref: so.no,
      description: `ขายให้ ${so.customerName}`,
      lines,
    });
    setSalesOrders(salesOrders.map((s) => (s.id === so.id ? { ...s, posted: true } : s)));
  };

  const getStatusBadge = (status) => {
    const map = {
      draft: 'badge-draft', confirmed: 'badge-confirmed', partial: 'badge-partial',
      delivered: 'badge-delivered', invoiced: 'badge-invoiced', cancelled: 'badge-cancelled',
    };
    return map[status] || 'badge-draft';
  };

  // Delivery notes
  const [editingDN, setEditingDN] = useState(null);
  const [newDN, setNewDN] = useState({
    customerId: '', dndate: formatDate(new Date()), soId: '', soNo: '',
    projectName: '', referenceDoc: '', note: '', status: 'draft',
    items: [{ productName: '', productCode: '', unit: '', description: '', qty: 1 }],
  });

  const handleDNChange = (field, value) => setNewDN({ ...newDN, [field]: value });
  const addDNItem = () => setNewDN((prev) => ({ ...prev, items: [...prev.items, { productName: '', productCode: '', unit: '', description: '', qty: 1 }] }));
  const removeDNItem = (index) => {
    if (newDN.items.length === 1) return;
    setNewDN((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));
  };

  const saveDeliveryNote = () => {
    const customer = customers.find((c) => c.id === newDN.customerId);
    const so = salesOrders.find((s) => s.no === newDN.soNo);
    const no = pickNewDocNo('deliveryNote', docPrefix(company, 'deliveryNote'), deliveryNotes, newDN.manualNo, docStartNumber(company, 'deliveryNote'));
    if (!no) return;
    const dn = {
      id: Date.now(),
      no,
      dndate: newDN.dndate,
      customerId: newDN.customerId || '',
      customerName: customer ? customer.name : '',
      soNo: newDN.soNo,
      invoiceNo: newDN.invoiceNo || '',
      projectName: newDN.projectName || '',
      referenceDoc: newDN.referenceDoc || '',
      note: newDN.note || '',
      status: 'draft',
      items: newDN.items.filter((it) => it.productName || it.qty),
    };
    setDeliveryNotes([dn, ...deliveryNotes]);
    setDnFromSource(false);
    setNewDN({
      customerId: '', dndate: formatDate(new Date()), soId: '', soNo: '',
      projectName: '', referenceDoc: '', note: '', status: 'draft',
      items: [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1 }],
    });
    setView('delivery_notes');
  };

  // Delivery note from a sales order or an invoice: pre-fills the form (nothing is saved until Save).
  const [dnFromSource, setDnFromSource] = useState(false);
  // Copies source lines. A description that just repeats the product name is dropped,
  // since the product is already shown in the select and name fields.
  const dnItemsFrom = (items) => (items && items.length
    ? items.map((it) => {
      const name = (it.productName || '').trim();
      const desc = (it.description || '').trim();
      return {
        productId: it.productId || '', productName: it.productName || '', productCode: it.productCode || '',
        unit: it.unit || '', description: desc && desc !== name ? it.description : '', qty: it.qty ?? 1,
      };
    })
    : [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1 }]);
  const openDNFromSource = (draft) => {
    setNewDN({
      customerId: '', dndate: formatDate(new Date()), soId: '', soNo: '', invoiceNo: '',
      projectName: '', referenceDoc: '', note: '', status: 'draft',
      ...draft,
    });
    setDnFromSource(true);
    setEditingDN(null);
    setView('delivery_note_form');
  };
  const createDNFromSalesOrder = (so) => openDNFromSource({
    customerId: so.customerId || '',
    soNo: so.no,
    projectName: so.projectName || '',
    referenceDoc: so.referenceDoc || '',
    note: so.note || '',
    items: dnItemsFrom(so.items),
  });
  const createDNFromInvoice = (inv) => {
    const qt = inv.quotationNo ? quotations.find((q) => q.no === inv.quotationNo) : null;
    openDNFromSource({
      customerId: inv.customerId || '',
      soNo: qt?.soNo || '',
      invoiceNo: inv.no,
      projectName: inv.projectName || '',
      referenceDoc: inv.no,
      note: inv.note || '',
      items: dnItemsFrom(inv.items),
    });
  };
  // Picking a sales order or invoice inside the delivery note form fills it in (new notes only).
  // Returns the fields it set so the form can update its own display state.
  const pickDNSource = (partial) => {
    let draft;
    if (partial.invoiceNo !== undefined) {
      const inv = partial.invoiceNo ? invoices.find((i) => i.no === partial.invoiceNo) : null;
      if (!inv) draft = { invoiceNo: '' };
      else {
        const qt = inv.quotationNo ? quotations.find((q) => q.no === inv.quotationNo) : null;
        draft = {
          invoiceNo: inv.no, soNo: qt?.soNo || '', customerId: inv.customerId || '',
          projectName: inv.projectName || '', referenceDoc: inv.no, note: inv.note || '',
          items: dnItemsFrom(inv.items),
        };
      }
    } else {
      const so = partial.soNo ? salesOrders.find((s) => s.no === partial.soNo) : null;
      if (!so) draft = { soNo: '' };
      else draft = {
        soNo: so.no, invoiceNo: '', customerId: so.customerId || '',
        projectName: so.projectName || '', referenceDoc: so.referenceDoc || '', note: so.note || '',
        items: dnItemsFrom(so.items),
      };
    }
    setDnFromSource(!!(draft.soNo || draft.invoiceNo));
    setNewDN((prev) => ({ ...prev, ...draft }));
    return draft;
  };

  const cancelDeliveryNoteForm = () => {
    if (dnFromSource) {
      setDnFromSource(false);
      setNewDN({
        customerId: '', dndate: formatDate(new Date()), soId: '', soNo: '', invoiceNo: '',
        projectName: '', referenceDoc: '', note: '', status: 'draft',
        items: [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1 }],
      });
    }
    setView('delivery_notes');
  };

  // Matches a delivery note line to a product (by id, else by name for older notes).
  const resolveProduct = (it) =>
    products.find((p) => String(p.id) === String(it.productId))
    || products.find((p) => p.name === it.productName);

  const handleDNItemChange = (index, field, value) => {
    const items = newDN.items.map((it, i) => {
      if (i !== index) return it;
      const next = { ...it, [field]: value };
      if (field === 'productId') {
        const p = products.find((x) => String(x.id) === String(value));
        if (p) {
          next.productName = p.name;
          next.productCode = p.code;
          next.unit = p.unit;
        }
      }
      return next;
    });
    setNewDN({ ...newDN, items });
  };

  // Issue button on a delivery note: opens Stock Issue/Receive in Issue mode with this DN as the reference.
  const [stockIssueRequest, setStockIssueRequest] = useState(null);
  const openStockIssueForDN = (dn) => {
    setStockIssueRequest({ ref: dn.no, nonce: Date.now() });
    setView('stock');
  };

  // Issue stock: deducts on-hand for each product on the delivery note and logs the movements.
  // (No longer wired to the DN list; kept for reference.)
  const issueDeliveryNote = (dn) => {
    if (dn.status === 'issued') return window.alert('ใบส่งของนี้ตัดสต็อกแล้ว');
    const lines = (dn.items || [])
      .map((it) => ({ it, product: resolveProduct(it), qty: Number(it.qty) || 0 }))
      .filter((l) => l.qty > 0);
    if (lines.length === 0) return window.alert('ไม่มีรายการสินค้าให้ตัดสต็อก');
    const missing = lines.filter((l) => !l.product);
    if (missing.length) {
      return window.alert(`ไม่พบสินค้าในระบบ: ${missing.map((l) => l.it.productName || '(ไม่ระบุ)').join(', ')}\nกรุณาเลือกสินค้าจากรายการให้ถูกต้อง`);
    }
    const need = {};
    lines.forEach((l) => { need[String(l.product.id)] = (need[String(l.product.id)] || 0) + l.qty; });
    const short = products.filter((p) => need[String(p.id)] && Number(p.onHand || 0) < need[String(p.id)]);
    if (short.length) {
      return window.alert('สต็อกไม่พอ:\n' + short.map((p) => `${p.code} ${p.name}: มี ${p.onHand}, ต้องการ ${need[String(p.id)]}`).join('\n'));
    }
    if (!window.confirm(`ตัดสต็อกตามใบส่งของ ${dn.no} ใช่หรือไม่?`)) return;

    const now = new Date().toISOString();
    // Allocate each line across locations (fullest location first), updating a working copy of products.
    let working = products;
    const moves = [];
    for (const [k, l] of lines.entries()) {
      const p = working.find((x) => String(x.id) === String(l.product.id));
      const alloc = allocateIssue(p, l.qty);
      if (!alloc) return window.alert(`สต็อกไม่พอ: ${p.code} ${p.name}`);
      alloc.forEach((a, j) => moves.push({
        id: `mv-${Date.now()}-${k}-${j}`, type: 'issue', date: dn.dndate, createdAt: now,
        productId: p.id, productCode: p.code, productName: p.name,
        unit: p.unit || l.it.unit || '', qty: a.qty, location: a.loc, lot: a.lot || '', ref: dn.no, note: dn.soNo ? `SO ${dn.soNo}` : '',
      }));
      working = working.map((x) => (x.id === p.id ? applyAllocation(x, alloc, -1) : x));
    }
    setProducts(working);
    setStockMovements([...moves, ...stockMovements]);
    setDeliveryNotes(deliveryNotes.map((d) => (d.id === dn.id ? { ...d, status: 'issued', issuedAt: now } : d)));
  };

  // Stock locations master list (codes are used in product.locations).
  const [stockLocations, setStockLocations] = usePersistentState('stockLocations', [
    { code: 'WH-01', name: 'Main warehouse' },
    { code: 'SHELF-A1', name: 'Shelf A1' },
  ]);
  const saveStockLocation = (rec) => setStockLocations([...stockLocations, rec]);
  const deleteStockLocation = (code) => {
    if (products.some((p) => (Number(locationMap(p)[code]) || 0) !== 0)) {
      return window.alert('ลบไม่ได้: ยังมีสต็อกอยู่ในที่เก็บนี้');
    }
    if (!window.confirm(`ลบที่เก็บ ${code} ใช่หรือไม่?`)) return;
    setStockLocations(stockLocations.filter((l) => l.code !== code));
  };

  // Receive / issue (manual). Returns an error message, or null on success.
  // lot (optional): receive stores it on the stock; issue/relocate take that lot (or oldest lots first if empty).
  const moveStock = (type, { date, productId, qty, ref, note, location, toLocation, lot, productionLot }) => {
    const p = products.find((x) => String(x.id) === String(productId));
    if (!p) return 'กรุณาเลือกสินค้า';
    const q = Number(qty);
    if (!(q > 0)) return 'จำนวนต้องมากกว่า 0';
    const lotNo = (lot || '').trim();
    const lotMsg = lotNo ? ` ของ Lot ${lotNo}` : '';
    if (type === 'transfer') {
      if (toLocation === undefined || toLocation === location) return 'กรุณาเลือกที่เก็บปลายทางให้ต่างจากต้นทาง';
      const pieces = allocateIssue(p, q, location, lotNo);
      if (!pieces) return `สต็อก${lotMsg}ไม่พอใน ${location || 'Unassigned'} (มี ${lotNo ? lotQtyAt(p, location, lotNo) : locationOnHand(p, location)})`;
      const now = new Date().toISOString();
      setProducts(products.map((x) => (x.id === p.id ? moveAllocation(x, pieces, location, toLocation) : x)));
      setStockMovements([{
        id: `mv-${Date.now()}`, type: 'transfer', date, createdAt: now,
        productId: p.id, productCode: p.code, productName: p.name, unit: p.unit || '',
        qty: q, location, toLocation, lot: lotNo, pieces: pieces.map(({ lot: l, qty: n }) => ({ lot: l, qty: n })), ref, note,
      }, ...stockMovements]);
      return null;
    }
    let alloc;
    if (type === 'receive') {
      alloc = [{ loc: location ?? UNASSIGNED, lot: lotNo, qty: q }];
    } else {
      // Issue may go below zero only if the company setting "allow negative stock" is on.
      alloc = allocateIssue(p, q, location ?? undefined, lotNo, !!company.allowNegativeStock);
      if (!alloc) return `สต็อก${lotMsg}ไม่พอในที่เก็บ ${location || 'Unassigned'} (มี ${lotNo ? lotQtyAt(p, location, lotNo) : locationOnHand(p, location)})`;
    }
    const now = new Date().toISOString();
    const moves = alloc.map((a, k) => ({
      id: `mv-${Date.now()}-${k}`, type, date, createdAt: now,
      productId: p.id, productCode: p.code, productName: p.name, unit: p.unit || '',
      qty: a.qty, location: a.loc, lot: a.lot || '', ref, note,
      // Issues into a production lot keep the lot and the product cost at issue time (materials cost).
      ...(type === 'issue' ? { productionLot: productionLot || '', unitCost: Number(p.cost) || 0 } : {}),
    }));
    setProducts(products.map((x) => (x.id === p.id ? applyAllocation(x, alloc, type === 'receive' ? 1 : -1) : x)));
    setStockMovements([...moves, ...stockMovements]);
    return null;
  };

  // Deletes a stock movement and reverses its effect on stock. Returns an error message, or null on success.
  const deleteMovement = (id) => {
    const mv = stockMovements.find((m) => m.id === id);
    if (!mv) return 'ไม่พบรายการ';
    const p = products.find((x) => String(x.id) === String(mv.productId));
    if (!p) return 'ไม่พบสินค้าของรายการนี้';
    const q = Number(mv.qty) || 0;
    const piece = { loc: mv.location, lot: mv.lot || '', qty: q };
    let updated;
    if (mv.type === 'transfer') {
      // Move back: toLocation -> location
      const back = (mv.pieces && mv.pieces.length ? mv.pieces : [{ lot: mv.lot || '', qty: q }])
        .map((x) => ({ loc: mv.toLocation, lot: x.lot || '', qty: Number(x.qty) }));
      const bad = back.find((x) => !pieceAvailable(p, x));
      if (bad) {
        return `ลบไม่ได้: สต็อก${bad.lot ? ` Lot ${bad.lot}` : ''}ใน ${mv.toLocation || 'Unassigned'} ไม่พอ`;
      }
      updated = moveAllocation(p, back, mv.toLocation, mv.location);
    } else if (mv.type === 'receive') {
      // Undo a receipt: stock goes out of that location
      if (!pieceAvailable(p, piece)) {
        return `ลบไม่ได้: สต็อก${piece.lot ? ` Lot ${piece.lot}` : ''}ใน ${mv.location || 'Unassigned'} ไม่พอ (มี ${locationOnHand(p, mv.location)})`;
      }
      updated = applyAllocation(p, [piece], -1);
    } else {
      // Undo an issue: stock comes back into that location
      updated = applyAllocation(p, [piece], 1);
    }
    setProducts(products.map((x) => (x.id === p.id ? updated : x)));
    setStockMovements(stockMovements.filter((m) => m.id !== id));
    return null;
  };

  // Receive a PO into stock and stage the purchase JV:
  //   Dr สินค้าคงเหลือ (net of VAT), Dr ภาษีซื้อ (VAT, if the PO uses VAT), Cr เจ้าหนี้การค้า (total).
  // Accounts are checked before any stock moves, so a missing account never leaves stock received without a JV.
  const receivePoToStock = (po, lines) => {
    const round2 = (n) => Math.round(n * 100) / 100;
    const postable = accounts.filter((a) => a.postable !== false && !a.header);
    const findAcc = (names) => postable.find((a) => names.includes(a.nameTh));
    const invAcc = findAcc(['สินค้าคงเหลือ', 'สินค้าคงคลัง']);
    const vatAcc = findAcc(['ภาษีมูลค่าเพิ่มซื้อ (VAT Input)', 'ภาษีซื้อ']);
    const apAcc = findAcc(['เจ้าหนี้การค้า']);
    if (!invAcc || !apAcc) return 'ไม่พบบัญชี สินค้าคงเหลือ หรือ เจ้าหนี้การค้า ในผังบัญชี — กรุณาตรวจ Chart of Accounts';

    const gross = lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitCost || 0), 0);
    let net = gross;
    let vat = 0;
    if (po.useVat !== false) {
      if (po.vatType === 'inclusive') { net = gross / (1 + VAT_RATE); vat = gross - net; }
      else vat = gross * VAT_RATE;
    }
    net = round2(net); vat = round2(vat);
    const total = round2(net + vat);
    if (vat > 0 && !vatAcc) return 'ไม่พบบัญชี ภาษีซื้อ ในผังบัญชี — กรุณาตรวจ Chart of Accounts';

    const err = receiveScanned(lines.map(({ unitCost, ...rest }) => rest));
    if (err) return err;

    const jvLines = [{ code: String(invAcc.code), name: invAcc.nameTh || '', debit: net, credit: 0 }];
    if (vat > 0) jvLines.push({ code: String(vatAcc.code), name: vatAcc.nameTh || '', debit: vat, credit: 0 });
    jvLines.push({ code: String(apAcc.code), name: apAcc.nameTh || '', debit: 0, credit: total });
    addJournalEntry({
      id: Date.now(),
      date: new Date().toISOString().slice(0, 10),
      ref: po.no,
      description: `รับสินค้าเข้าคลังจาก ${po.no}${po.vendorName ? ` - ${po.vendorName}` : ''}`,
      lines: jvLines,
      payable: { poNo: po.no, vendorId: po.vendorId, vendorName: po.vendorName || '', amount: total, vat },
    });
    return null;
  };

  // Batch receive of scanned items, applied in one update so several products don't overwrite each other.
  // lines: [{ productId, qty, location, ref }]. Returns an error message, or null on success.
  const receiveScanned = (lines) => {
    if (!lines.length) return 'ไม่มีรายการที่จะรับเข้า';
    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    let working = products;
    const moves = [];
    for (let k = 0; k < lines.length; k++) {
      const ln = lines[k];
      const q = Number(ln.qty);
      if (!(q > 0)) return 'จำนวนต้องมากกว่า 0';
      const p = working.find((x) => String(x.id) === String(ln.productId));
      if (!p) return 'ไม่พบสินค้า';
      const lotNo = (ln.lot || '').trim();
      working = working.map((x) => (x.id === p.id ? applyAllocation(x, [{ loc: ln.location, lot: lotNo, qty: q }], 1) : x));
      moves.push({
        id: `mv-${Date.now()}-${k}`, type: 'receive', date, createdAt: now,
        productId: p.id, productCode: p.code, productName: p.name, unit: p.unit || '',
        qty: q, location: ln.location, lot: lotNo, ref: ln.ref || '', note: 'Scan receive',
      });
    }
    setProducts(working);
    setStockMovements([...moves, ...stockMovements]);
    return null;
  };

  const renderView = () => {
    switch (view) {
      case 'sales_orders':
        return (
          <SalesOrdersList
            orders={salesOrders}
            onImportShopee={importShopeeOrders}
            statusLabels={STATUS_LABELS}
            getStatusBadge={getStatusBadge}
            formatDateTH={formatDateTH}
            onEdit={(so) => { setEditingSO(so); setView('sales_order_form'); }}
            onPrint={(so) => { setEditingSO(so); setView('sales_order_print'); }}
            onDelete={deleteSalesOrder}
            onPost={postSalesOrder}
            onCreateDeliveryNote={createDNFromSalesOrder}
            onAdd={() => { setEditingSO(null); setConvertingSOQT(null); setView('sales_order_form'); }}
            customers={customers}
            employees={employees}
            products={products}
          />
        );
      case 'sales_order_form':
        return (
          <SalesOrderForm
            so={editingSO}
            customers={customers}
            employees={employees}
            products={products}
            productUnits={productUnits}
            VAT_RATE={VAT_RATE}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            initialData={editingSO ? null : newSO}
            onSave={saveSalesOrder}
            onCancel={cancelSalesOrderForm}
            computeTotals={computeTotals}
            handleChange={handleSOChange}
            handleItemChange={handleItemChange}
            addItem={addItem}
            removeItem={removeItem}
            newSO={newSO}
            docNoMode={docNumberMode(company, 'salesOrder')}
          />
        );
      case 'sales_order_print':
        return (
          <PrintPreviewModal
            isOpen={true}
            onClose={() => setView('sales_orders')}
            doc={editingSO}
            company={company}
            docType="sales_order"
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onPrint={() => window.print()}
            defaultLayout={company.salesOrderLayout || 'v3'}
          />
        );
      case 'quotation_print':
        return (
          <PrintPreviewModal
            isOpen={true}
            onClose={() => setView('quotations')}
            doc={editingQT}
            company={company}
            docType="quotation"
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onPrint={() => window.print()}
            defaultLayout={company.quotationLayout || 'v3'}
          />
        );
      case 'credit_debit_notes':
        return (
          <CreditDebitNotesList
            notes={creditDebitNotes}
            formatDateTH={formatDateTH}
            onAdd={(type) => { setEditingCDN(null); setNewCDNType(type); setView('credit_debit_note_form'); }}
            onEdit={(cn) => { setEditingCDN(cn); setView('credit_debit_note_form'); }}
            onPrint={(cn) => { setEditingCDN(cn); setView('credit_debit_note_print'); }}
          />
        );
      case 'credit_debit_note_form':
        return (
          <CreditDebitNoteForm
            key={editingCDN ? `edit-${editingCDN.id}` : `new-${newCDNType}`}
            type={editingCDN ? editingCDN.type : newCDNType}
            doc={editingCDN}
            customers={customers}
            invoices={invoices}
            products={products}
            productUnits={productUnits}
            company={company}
            formatDate={formatDate}
            onSave={saveCreditDebitNote}
            onCancel={() => { setEditingCDN(null); setView('credit_debit_notes'); }}
          />
        );
      case 'credit_debit_note_print':
        return (
          <PrintPreviewModal
            isOpen={true}
            onClose={() => setView('credit_debit_notes')}
            doc={editingCDN}
            company={company}
            docType={editingCDN?.type === 'debit' ? 'debit_note' : 'credit_note'}
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onPrint={() => window.print()}
            defaultLayout={editingCDN?.type === 'debit' ? (company.debitNoteLayout || 'v3') : (company.creditNoteLayout || 'v3')}
          />
        );
      case 'delivery_notes':
        return (
          <DeliveryNotesList
            notes={deliveryNotes}
            formatDateTH={formatDateTH}
            onAdd={() => { setEditingDN(null); setView('delivery_note_form'); }}
            onIssue={openStockIssueForDN}
            onEdit={(dn) => { setEditingDN(dn); setView('delivery_note_form'); }}
            onPrint={(dn) => { setEditingDN(dn); setView('delivery_note_print'); }}
          />
        );
      case 'delivery_note_form':
        return (
          <DeliveryNoteForm
            dn={editingDN}
            customers={customers}
            products={products}
            productUnits={productUnits}
            salesOrders={salesOrders}
            invoices={invoices}
            onPickSource={pickDNSource}
            theme={getDocThemeColor(company, 'delivery_note')}
            formatDate={formatDate}
            initialData={editingDN ? null : newDN}
            onSave={saveDeliveryNote}
            onCancel={cancelDeliveryNoteForm}
            handleChange={handleDNChange}
            handleItemChange={handleDNItemChange}
            addItem={addDNItem}
            removeItem={removeDNItem}
            newDN={newDN}
            docNoMode={docNumberMode(company, 'deliveryNote')}
          />
        );
      case 'delivery_note_print':
        return (
          <PrintPreviewModal
            isOpen={true}
            onClose={() => setView('delivery_notes')}
            doc={editingDN}
            company={company}
            docType="delivery_note"
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onPrint={() => window.print()}
            defaultLayout={company.deliveryNoteLayout || 'v3'}
          />
        );
      case 'quotations':
        return (
          <QuotationsList
            quotations={quotations}
            invoices={invoices}
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onAdd={() => { setEditingQT(null); setView('quotation_form'); }}
            onEdit={(qt) => { setEditingQT(qt); setView('quotation_form'); }}
            onPrint={(qt) => { setEditingQT(qt); setView('quotation_print'); }}
            onDelete={deleteQuotation}
            onConvertToInvoice={convertQuotationToInvoice}
            onRevertConversion={revertQuotationConversion}
            onConvertToSalesOrder={convertQuotationToSalesOrder}
          />
        );
      case 'sales_history':
        return (
          <SalesHistory
            salesOrders={salesOrders}
            quotations={quotations}
            formatCurrency={formatCurrency}
          />
        );
      case 'sales_report':
        return <SalesReport invoices={invoices} />;
      case 'vat_output_report':
        return <VatReport kind="output" invoices={invoices} creditDebitNotes={creditDebitNotes} companies={companyList} />;
      case 'vat_input_report':
        return <VatReport kind="input" bills={apBills} contacts={contactList} companies={companyList} />;
      case 'vat_pp30':
        return <PP30Report invoices={invoices} creditDebitNotes={creditDebitNotes} bills={apBills} contacts={contactList} companies={companyList} />;
      case 'inventory_reports':
        return <InventoryReports products={products} stockLocations={stockLocations} movements={stockMovements} />;
      case 'purchase_orders':
        return (
          <PurchaseOrders
            orders={purchaseOrders}
            vendors={contactList.filter((c) => c.type === 'vendor' || c.type === 'both')}
            onSaveContact={saveContact}
            company={company}
            products={products}
            productUnits={productUnits}
            formatCurrency={formatCurrency}
            formatDateTH={formatDateTH}
            onSave={savePurchaseOrder}
            onDelete={deletePurchaseOrder}
            canCreate={can('purchase_orders', 'create')}
            canEdit={can('purchase_orders', 'edit')}
            canDelete={can('purchase_orders', 'delete')}
          />
        );
      case 'cheque_register':
        return (
          <ChequeRegister
            receipts={chequeRegisterRows}
            accounts={chartOfAccounts}
            dateText={(d) => (d ? formatDateTH(d) : '—')}
            onPostCheque={clearChequeRow}
          />
        );
      case 'payment_receipts':
        return (
          <IncomeReceipts
            receipts={incomeReceipts}
            chequeRows={chequeRegisterRows}
            contacts={contactList}
            invoices={invoices}
            accounts={chartOfAccounts}
            company={company}
            formatDateTH={formatDateTH}
            onSave={saveIncomeReceipt}
            onPostCheque={clearChequeRow}
            onDelete={deleteIncomeReceipt}
            canCreate={can('purchase_orders', 'create')}
            canEdit={can('purchase_orders', 'edit')}
            canDelete={can('purchase_orders', 'delete')}
          />
        );
      case 'payment_orders':
        return (
          <PaymentOrders
            kind="payment"
            orders={paymentOrders}
            accounts={chartOfAccounts}
            whtRecords={whtRecords}
            vendors={contactList.filter((c) => c.type === 'vendor' || c.type === 'both')}
            purchaseOrders={purchaseOrders}
            company={company}
            formatDateTH={formatDateTH}
            onSave={savePaymentOrder}
            onDelete={deletePaymentOrder}
            canCreate={can('purchase_orders', 'create')}
            canEdit={can('purchase_orders', 'edit')}
            canDelete={can('purchase_orders', 'delete')}
          />
        );
      case 'payroll':
        return (
          <Payroll
            employees={payrollEmployees}
            setEmployees={setPayrollEmployees}
            runs={payrollRuns}
            setRuns={setPayrollRuns}
            settings={payrollSettings}
            accounts={chartOfAccounts}
            onPaySalary={paySalaryToVJ}
            onResetPeriod={resetPayrollPeriod}
            canCreate={can('payroll', 'create')}
            canEdit={can('payroll', 'edit')}
            canDelete={can('payroll', 'delete')}
          />
        );
      case 'payroll_settings':
        return (
          <PayrollSettings
            settings={payrollSettings}
            onSave={(s) => setPayrollSettings(normalizePayrollSettings(s))}
            employees={payrollEmployees}
            onImportEmployees={setPayrollEmployees}
            canEdit={can('company_settings', 'edit')}
            canEditEmployees={can('payroll', 'edit')}
          />
        );
      case 'wht_records':
        return (
          <WhtRecords
            records={whtRecords}
            company={company}
            formatDateTH={formatDateTH}
            onSave={saveWhtRecord}
            onDelete={deleteWhtRecord}
            canCreate={can('account_payables', 'create')}
            canEdit={can('account_payables', 'edit')}
            canDelete={can('account_payables', 'delete')}
          />
        );
      case 'account_payables':
        return (
          <AccountPayables
            bills={apBills}
            accounts={chartOfAccounts}
            onResetPayment={(bill) => {
              // Delete the payment JV/VJ that was created for this bill (if any), then clear the Posted status.
              const jvNo = bill.payment?.jvNo;
              if (jvNo) setJournals((prev) => prev.filter((j) => j.no !== jvNo));
              setApBills(apBills.map((b) => {
                if (b.id !== bill.id) return b;
                const { payment, ...rest } = b;
                return rest;
              }));
            }}
            onPostPayment={(bill, edited) => {
              const entry = addJournalEntry({
                id: Date.now(),
                date: edited.date,
                ref: bill.billNo,
                description: edited.description,
                lines: edited.lines,
                // Supplier invoice image kept as a reference for this payment
                ...(edited.reference ? { reference: edited.reference } : {}),
              });
              // Remember the payment JV on the bill so its row shows "Posted".
              if (entry) {
                setApBills(apBills.map((b) => (b.id === bill.id
                  ? { ...b, payment: { jvNo: entry.no, date: entry.date, posted: entry.posted !== false } }
                  : b)));
              }
            }}
          />
        );
      case 'sales_receivables':
        return (
          <SalesReceivables
            invoices={invoices}
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
          />
        );
      case 'invoices':
        return (
          <InvoicesList
            invoices={invoices}
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onAdd={() => { setConvertingQT(null); setEditingInvoice(null); setView('invoice_form'); }}
            onEdit={(inv) => { setConvertingQT(null); setEditingInvoice(inv); setView('invoice_form'); }}
            onPrint={(inv) => { setEditingINV(inv); setView('invoice_print'); }}
            onPrintPreprint={(inv) => { setEditingINV(inv); setView('invoice_preprint_print'); }}
            onConvertToReceipt={convertInvoiceToReceipt}
            onCreateDeliveryNote={createDNFromInvoice}
            onPostJV={postInvoiceToJV}
            accounts={accounts}
            onDelete={deleteInvoice}
            onResetReceipt={resetReceipt}
          />
        );
      case 'invoice_form':
        return (
          <InvoiceForm
            key={editingInvoice ? `edit-inv-${editingInvoice.id}` : convertingQT ? `inv-from-${convertingQT.id}` : 'new-invoice'}
            customers={customers}
            employees={employees}
            products={products}
            productUnits={productUnits}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            computeTotals={computeTotals}
            onSave={saveInvoice}
            onSaveContact={saveContact}
            onCancel={cancelInvoiceForm}
            initial={editingInvoice ? editingInvoice : convertingQT ? invoiceDraftFromQuotation(convertingQT) : undefined}
            editNo={editingInvoice?.no}
            docNoMode={docNumberMode(company, 'invoice')}
            sourceQuotationNo={convertingQT?.no}
            theme={getDocThemeColor(company, 'invoice')}
          />
        );
      case 'invoice_print':
        return (
          <PrintPreviewModal
            isOpen={true}
            onClose={() => setView('invoices')}
            doc={editingINV}
            company={company}
            docType="invoice"
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onPrint={() => window.print()}
            defaultLayout={company.invoiceLayout || 'v3'}
          />
        );
      case 'invoice_preprint_print':
        return (
          <InvoicePreprintPrint
            inv={editingINV}
            company={company}
            formatDateTH={formatDateTH}
            onBack={() => setView('invoices')}
          />
        );
      case 'receipts':
        return (
          <ReceiptsList
            receipts={receipts}
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onAdd={() => { setConvertingINV(null); setEditingReceiptRec(null); setView('receipt_form'); }}
            onEdit={editReceipt}
            onPrint={(rc) => { setEditingRC(rc); setView('receipt_print'); }}
            onDelete={deleteReceipt}
            onPostJV={postReceiptToJV}
            accounts={chartOfAccounts}
          />
        );
      case 'receipt_form':
        return (
          <ReceiptForm
            key={editingReceiptRec ? `rc-edit-${editingReceiptRec.id}` : convertingINV ? `rc-from-${convertingINV.id}` : 'new-receipt'}
            invoices={invoices}
            accounts={chartOfAccounts}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            onSave={saveReceipt}
            onCancel={cancelReceiptForm}
            presetInvoice={convertingINV || undefined}
            editing={editingReceiptRec || undefined}
            docNoMode={docNumberMode(company, 'receipt')}
            theme={getDocThemeColor(company, 'receipt')}
          />
        );
      case 'receipt_print':
        return (
          <PrintPreviewModal
            isOpen={true}
            onClose={() => setView('receipts')}
            doc={editingRC}
            company={company}
            docType="receipt"
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
            onPrint={() => window.print()}
            defaultLayout={company.receiptLayout || 'v3'}
          />
        );
      case 'quotation_form':
        return (
          <QuotationForm
            key={editingQT ? editingQT.id : 'new'}
            quotation={editingQT}
            customers={customers}
            employees={employees}
            products={products}
            productUnits={productUnits}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            computeTotals={computeTotals}
            onSave={saveQuotation}
            onSaveContact={saveContact}
            docNoMode={docNumberMode(company, 'quotation')}
            onCancel={() => { setEditingQT(null); setView('quotations'); }}
            theme={getDocThemeColor(company, 'quotation')}
          />
        );
      case 'company_settings':
        return (
          <CompanySettings
            company={company}
            defaultCompany={defaultCompany}
            onSave={saveCompany}
            isSuperuser={currentUser?.role === 'superuser'}
            superuserName={currentUser?.username || ''}
            countBudgetYearRecords={countBudgetYearRecords}
            onResetBudgetYear={resetBudgetYearData}
            isTenantAdmin={currentUser?.role === 'admin' && !!currentUser?.tenantId}
            currentUsername={currentUser?.username || ''}
          />
        );
      case 'contacts':
        return <Contacts contacts={contactList} onSave={saveContact} onImport={importContacts} onDelete={deleteContact} />;
      case 'products':
      case 'product_settings':
        return (
          <Products
            key={view}
            showSettingsInitially={view === 'product_settings'}
            products={products}
            productUnits={productUnits}
            categories={productCategories}
            subCategories={productSubCategories}
            onSave={saveProduct}
            onImport={importProducts}
            onDelete={deleteProduct}
            onOpen={(p) => { setDetailProductId(p.id); setView('product_detail'); }}
            onSaveCategories={setProductCategories}
            onSaveSubCategories={setProductSubCategories}
          />
        );
      case 'product_detail': {
        const product = products.find((p) => String(p.id) === String(detailProductId));
        if (!product) {
          return (
            <div className="page">
              <div className="card">ไม่พบสินค้า <button className="btn btn-outline btn-sm" onClick={() => setView('products')}>Back to Products</button></div>
            </div>
          );
        }
        return (
          <ProductDetail
            product={product}
            categories={productCategories}
            subCategories={productSubCategories}
            salesOrders={salesOrders}
            quotations={quotations}
            deliveryNotes={deliveryNotes}
            stockMovements={stockMovements}
            stockLocations={stockLocations}
            products={products}
            productUnits={productUnits}
            onSave={saveProduct}
            onMoveStock={moveStock}
            onSaveLocation={saveStockLocation}
            onDeleteLocation={deleteStockLocation}
            onBack={() => setView('products')}
          />
        );
      }
      case 'stock':
        return (
          <StockIssueReceive
            products={products}
            purchaseOrders={purchaseOrders}
            deliveryNotes={deliveryNotes}
            issueRequest={stockIssueRequest}
            onReceivePo={receivePoToStock}
            movements={stockMovements}
            stockLocations={stockLocations}
            onMoveStock={moveStock}
            productionLots={productionLots}
            onReceiveScanned={receiveScanned}
            onDeleteMovement={deleteMovement}
          />
        );
      case 'accounts':
        return <ChartOfAccounts
          accounts={chartOfAccounts}
          journals={postedJournals}
          onAdd={addAccount}
          onReplaceAll={setAccounts}
          onLoadTemplate={(key) => setAccounts(templateAccounts(key))}
          onDelete={(code) => setAccounts((prev) => prev.filter((a) => String(a.code) !== code))}
          onUpdate={(code, patch) => setAccounts((prev) => prev.map((a) => (String(a.code) === code ? { ...a, ...patch } : a)))}
        />;
      case 'journals':
        if (showJournalForm) {
          return <JournalForm accounts={chartOfAccounts} virtualEnabled={virtualJournalEnabled} onSave={saveManualJournal} onCancel={() => setShowJournalForm(false)} />;
        }
        return (
          <JournalList
            journals={postedJournals}
            formatDateTH={formatDateTH}
            toolbar={createJournalButton}
            notice={journalNotice?.view === 'journals' ? journalNotice.text : null}
            showDateFilter
            onReverseConfirm={reverseJournalEntry}
          />
        );
      case 'virtual_journals':
        if (showJournalForm) {
          return <JournalForm accounts={chartOfAccounts} virtualEnabled={virtualJournalEnabled} onSave={saveManualJournal} onCancel={() => setShowJournalForm(false)} />;
        }
        return (
          <JournalList
            journals={virtualJournals}
            formatDateTH={formatDateTH}
            notice={journalNotice?.view === 'virtual_journals' ? journalNotice.text : null}
            title="Virtual Journals"
            emptyText={t('No entries in virtual journals yet')}
            onPost={postVirtualJournal}
            onDelete={deleteVirtualJournal}
            accounts={chartOfAccounts}
            onUpdate={updateVirtualJournal}
            selectedIds={selectedVJ}
            onToggleSelect={toggleSelectVJ}
            onToggleSelectAll={toggleSelectAllVJ}
            onPostSelected={postSelectedVirtualJournals}
            toolbar={(
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400 }}>
                  <input
                    type="checkbox"
                    checked={virtualJournalEnabled}
                    onChange={(e) => setVirtualJournalEnabled(e.target.checked)}
                  />
                  เปิดใช้สมุดรายวันเสมือน (Virtual journal mode)
                </label>
                {createJournalButton}
              </div>
            )}
          />
        );
      case 'production_lots':
        return (
          <ProductionCosting
            lots={productionLots}
            onChange={setProductionLots}
            products={products}
            productUnits={productUnits}
            employees={payrollEmployees}
            movements={stockMovements}
            settings={productionSettings}
            canCreate={can('production_cost', 'create')}
            canEdit={can('production_cost', 'edit')}
            canDelete={can('production_cost', 'delete')}
          />
        );
      case 'production_overhead':
        return (
          <ProductionOverheadSettings
            settings={productionSettings}
            onChange={setProductionSettings}
            canEdit={can('production_cost', 'edit')}
          />
        );
      case 'currencies':
        return <Currencies currencies={currencies} onChange={setCurrencies} />;
      case 'admin_panel':
        if (currentUser?.role !== 'admin' && currentUser?.role !== 'superuser') {
          return <div className="page"><div className="card">เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่เข้าหน้านี้ได้</div></div>;
        }
        return <AdminPanel users={users} currentUsername={currentUser?.username} currentTenantId={currentUser?.tenantId} isSuperuser={currentUser?.role === 'superuser' && !currentUser?.tenantId} onChange={setUsers} />;
      case 'user_management':
        if (currentUser?.role !== 'admin' && currentUser?.role !== 'superuser') {
          return <div className="page"><div className="card">เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่เข้าหน้านี้ได้</div></div>;
        }
        return <UserManagement users={users} currentUsername={currentUser?.username} currentTenantId={currentUser?.tenantId} viewerIsSuperuser={currentUser?.role === 'superuser'} onChange={setUsers} />;
      case 'activity_log':
        if (currentUser?.role !== 'admin' && currentUser?.role !== 'superuser') {
          return <div className="page"><div className="card">เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่เข้าหน้านี้ได้</div></div>;
        }
        return <ActivityLog />;
      case 'user_manual':
        return <UserManual />;
      case 'ai_ocr_journal':
        return <AiOcr accounts={chartOfAccounts} contacts={contactList} onCreateContact={saveContact} onCreateJournal={saveOcrJournal} />;
      case 'trial_balance':
      case 'cash_flow':
      case 'profit_loss':
      case 'balance_sheet':
      case 'financial_ratios':
      case 'bank_reconciliation':
        return <FinancialStatements view={view} journals={postedJournals} accounts={chartOfAccounts} />;
      case 'dashboard':
      default:
        return (
          <Dashboard
            data={dashboardData}
            formatDateTH={formatDateTH}
            formatCurrency={formatCurrency}
          />
        );
    }
  };

  // Add print-mode class to body and html when in print mode
  useEffect(() => {
    if (printMode) {
      document.body.classList.add('print-mode');
      document.documentElement.classList.add('print-mode');
    } else {
      document.body.classList.remove('print-mode');
      document.documentElement.classList.remove('print-mode');
    }
    return () => {
      document.body.classList.remove('print-mode');
      document.documentElement.classList.remove('print-mode');
    };
  }, [printMode]);

  return (
    <div className={`app-layout ${printMode ? 'print-mode' : ''}`}>
      {!printMode && (
        <>
          <SidebarMenu
          activeRoute={view}
          onRouteChange={setView}
          company={company}
          pendingCounts={{ virtual_journals: virtualJournals.length }}
          groupPendingCounts={{ journals: virtualJournals.length }}
          pendingColors={{ virtual_journals: vjBadgeColor, journals: vjBadgeColor }}
        />
          <main className="app-main">
            {!/_print$/.test(view) && <AiChat accounts={chartOfAccounts} onCreateJournal={saveOcrJournal} />}
            <div className="app-header">
              <h1 className="app-title">{t(view === 'sales_orders' ? 'Sales Orders' : view === 'sales_order_form' ? 'Sales Order Form' : view === 'sales_order_print' ? 'Print Sales Order' : view === 'delivery_notes' ? 'Delivery Notes' : view === 'delivery_note_form' ? 'Delivery Note Form' : view === 'delivery_note_print' ? 'Print Delivery Note' : view === 'accounts' ? 'Chart of Accounts' : view === 'journals' ? 'Journals' : view === 'virtual_journals' ? 'Virtual Journals' : view === 'ai_ocr_journal' ? 'AI-OCR Journal Draft' : view === 'quotations' ? 'Quotations' : view === 'quotation_form' ? 'Quotation Form' : view === 'sales_history' ? 'Sales History' : view === 'sales_report' ? 'Sales Report' : view === 'vat_output_report' ? 'Output VAT Report' : view === 'vat_input_report' ? 'Input VAT Report' : view === 'inventory_reports' ? 'Inventory Reports' : view === 'sales_receivables' ? 'Sales Receivables' : view === 'invoices' ? 'Invoices' : view === 'invoice_form' ? 'Invoice Form' : view === 'invoice_print' ? '' : view === 'invoice_preprint_print' ? '' : view === 'receipts' ? 'Receipts' : view === 'receipt_print' ? 'Print Receipt' : view === 'receipt_form' ? 'Receipt Form' : view === 'contacts' ? 'Contacts' : view === 'company_settings' ? 'Company Settings' : view === 'products' ? 'Inventory / Products' : view === 'product_settings' ? 'Item Code & Categories' : view === 'stock' ? 'Stock Issue / Receive' : view === 'product_detail' ? 'Product Detail' : view === 'activity_log' ? 'Activity Log' : view === 'credit_debit_notes' ? 'Credit/Debit Notes' : view === 'credit_debit_note_form' ? 'Credit/Debit Note Form' : view === 'credit_debit_note_print' ? 'Print Credit/Debit Note' : view === 'purchase_orders' ? 'Purchase Order' : view === 'account_payables' ? 'Account Payables' : view === 'payment_orders' ? 'Payment Orders (ใบสั่งจ่าย)' : view === 'payment_receipts' ? 'Receipts (ใบรับเงิน)' : view === 'cheque_register' ? 'ทะเบียนเช็ครับ (Cheque Register)' : view === 'wht_records' ? 'Withholding Tax (หัก ณ ที่จ่าย)' : view === 'payroll' ? 'Payroll (เงินเดือน)' : view === 'payroll_settings' ? 'Payroll Settings' : view === 'user_manual' ? 'User Manual' : view === 'trial_balance' ? 'Trial Balance' : view === 'cash_flow' ? 'Cash Flow' : view === 'profit_loss' ? 'Profit & Loss' : view === 'balance_sheet' ? 'Balance Sheet' : view === 'production_lots' ? 'Production Costing' : view === 'production_overhead' ? 'Overhead Settings' : 'Dashboard')}</h1>
            </div>
            {routeModule(view) && !can(routeModule(view), 'view')
              ? <div className="page"><div className="card">{t('You do not have access to this page')}</div></div>
              : renderView()}
          </main>
        </>
      )}
      {printMode && (
        <div className="print-preview">
          <button className="btn btn-outline btn-sm no-print" onClick={() => setPrintMode(false)} style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 1000 }}>
            <ArrowLeft size={18} /> {t('Back to App')}
          </button>
          {renderView()}
        </div>
      )}
    </div>
  );
}


function getStatusBadge(status) {
  const map = {
    draft: 'badge-draft', confirmed: 'badge-confirmed', partial: 'badge-partial',
    delivered: 'badge-delivered', invoiced: 'badge-invoiced', cancelled: 'badge-cancelled',
  };
  return map[status] || 'badge-draft';
}

// ========== SALES ORDERS LIST ==========
function SalesOrdersList({ orders, statusLabels, getStatusBadge, formatDateTH, onEdit, onPrint, onDelete, onPost, onAdd, onCreateDeliveryNote, onImportShopee, customers, employees, products }) {
  const { can } = useAuth();
  const canCreateDN = can('delivery_notes', 'create');
  const canCreate = can('sales_orders', 'create');
  const canEdit = can('sales_orders', 'edit');
  const canDelete = can('sales_orders', 'delete');
  const [showShopee, setShowShopee] = useState(false);
  const handleShopeeSubmit = (rows) => {
    const n = onImportShopee ? onImportShopee(rows) : 0;
    setShowShopee(false);
    window.alert(`นำเข้าออเดอร์ Shopee ${n} รายการเป็นใบสั่งขายแล้ว`);
  };
  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Sales Orders</div>
        <div className="flex gap-2">
          {canCreate && onImportShopee && (
            <button className="btn btn-outline" onClick={() => setShowShopee(true)}>
              <Download size={18} /> Import Shopee
            </button>
          )}
          {canCreate && (
            <button className="btn btn-primary" onClick={onAdd}>
              <Plus size={18} /> Create Sales Order
            </button>
          )}
        </div>
      </div>
      {showShopee && (
        <ShopeeImportModal onClose={() => setShowShopee(false)} onSubmit={handleShopeeSubmit} />
      )}
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Salesperson</th>
              <th className="text-end">Total</th>
              <th>Status</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan={7} className="text-center text-muted">No sales orders</td></tr>
            ) : (
              orders.map((so) => (
                <tr key={so.id}>
                  <td>{so.no}</td>
                  <td>{formatDateTH(so.sodate)}</td>
                  <td>{so.customerName}</td>
                  <td>{so.salespersonName || '—'}</td>
                  <td className="text-end">{formatCurrency(so.total)}</td>
                  <td><span className={`badge ${getStatusBadge(so.status)}`}>{statusLabels[so.status]}</span></td>
                  <td className="text-center">
                    <ActionMenu items={[
                      {
                        label: 'Print',
                        icon: <Printer size={16} />,
                        onClick: () => onPrint(so),
                      },
                      canCreateDN && onCreateDeliveryNote && {
                        label: 'Delivery Note',
                        icon: <Truck size={16} />,
                        onClick: () => onCreateDeliveryNote(so),
                      },
                      canEdit && {
                        label: 'Edit',
                        icon: <Edit size={16} />,
                        onClick: () => onEdit(so),
                      },
                      canDelete && {
                        label: 'Delete',
                        icon: <Trash2 size={16} />,
                        onClick: () => onDelete(so.id),
                        danger: true,
                      },
                    ]} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ========== SALES ORDER FORM ==========
function SalesOrderForm({ so, customers, employees, products, productUnits, VAT_RATE, formatDate, formatCurrency, initialData, onSave, onCancel, computeTotals, handleChange, handleItemChange, addItem, removeItem, newSO, docNoMode }) {
  const { can } = useAuth();
  const canWrite = so ? can('sales_orders', 'edit') : can('sales_orders', 'create');
  const data = initialData || (so || {
    customerId: '', sodate: formatDate(new Date()), expectedDate: '',
    salespersonId: '', useVat: true, vatType: 'exclusive',
    discountType: 'amount', discount: 0, discountPercent: 0,
    projectName: '', referenceDoc: '', paymentTerms: '', note: '',
    items: [{ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 }],
  });
  const [local, setLocal] = useState(data);
  const { subtotal, discount, discountPercent, vat, total } = computeTotals(
    local.items, local.discountType, local.discount, local.discountPercent, local.useVat, local.vatType,
  );
  const customer = customers.find((c) => c.id === local.customerId);

  const handleField = (field, value) => {
    setLocal({ ...local, [field]: value });
    handleChange(field, value);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">{so ? 'Edit Sales Order' : 'Create Sales Order'}</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            <ArrowLeft size={18} /> Back
          </button>
          {canWrite && (
            <button className="btn btn-success" onClick={onSave}>
              <Save size={18} /> Save Sales Order
            </button>
          )}
        </div>
      </div>
      <div className="card">
        {!so && docNoMode === 'manual' && (
          <div className="row-2" style={{ marginBottom: '1rem' }}>
            <div className="col">
              <label>Sales Order Number</label>
              <input type="text" value={local.manualNo || ''} placeholder="เช่น SO-0001" onChange={(e) => handleField('manualNo', e.target.value)} />
            </div>
          </div>
        )}
        <div className="row-2">
          <div className="col">
            <label>Customer</label>
            <select value={local.customerId} onChange={(e) => handleField('customerId', e.target.value)}>
              <option value="">-- Select Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {customer && (
              <div className="meta-line">
                Tax ID: {customer.taxId || '—'} &nbsp;|&nbsp; Address: {customer.address || '—'}
              </div>
            )}
          </div>
          <div className="col">
            <label>Sales Date</label>
            <input type="date" value={local.sodate} onChange={(e) => handleField('sodate', e.target.value)} />
          </div>
          <div className="col">
            <label>Expected Delivery</label>
            <input type="date" value={local.expectedDate || ''} onChange={(e) => handleField('expectedDate', e.target.value)} />
          </div>
          <div className="col">
            <label>Salesperson</label>
            <select value={local.salespersonId} onChange={(e) => handleField('salespersonId', e.target.value)}>
              <option value="">--</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>VAT Type</label>
            <select value={local.useVat ? '1' : '0'} onChange={(e) => handleField('useVat', e.target.value === '1')}>
              <option value="1">With VAT (7%)</option>
              <option value="0">No VAT</option>
            </select>
            {local.useVat && (
              <select value={local.vatType} onChange={(e) => handleField('vatType', e.target.value)} style={{ marginTop: '0.5rem' }}>
                <option value="exclusive">Exclusive VAT</option>
                <option value="inclusive">Inclusive VAT</option>
              </select>
            )}
          </div>
          <div className="col">
            <label>Discount Type</label>
            <select value={local.discountType} onChange={(e) => handleField('discountType', e.target.value)}>
              <option value="amount">Amount</option>
              <option value="percent">Percent</option>
            </select>
          </div>
          <div className="col">
            <label>Discount</label>
            <input type="number" step="0.01" value={local.discount || 0} onChange={(e) => handleField('discount', e.target.value)} />
          </div>
          <div className="col">
            <label>Project Name</label>
            <input type="text" value={local.projectName || ''} onChange={(e) => handleField('projectName', e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Reference Document</label>
            <input type="text" value={local.referenceDoc || ''} onChange={(e) => handleField('referenceDoc', e.target.value)} />
          </div>
          <div className="col">
            <label>Payment Terms</label>
            <input type="text" value={local.paymentTerms || ''} onChange={(e) => handleField('paymentTerms', e.target.value)} />
          </div>
          <div className="col">
            <label>Note</label>
            <input type="text" value={local.note || ''} onChange={(e) => handleField('note', e.target.value)} />
          </div>
        </div>

        <div className="table-section" style={{ marginTop: '1.5rem' }}>
          <div className="table-header">
            <span>Items</span>
            {canWrite && (
              <button className="btn btn-outline btn-sm" onClick={addItem}>
                <Plus size={16} /> Add Item
              </button>
            )}
          </div>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '8%' }}>#</th>
                <th>Product / Description</th>
                <th className="text-end" style={{ width: '10%' }}>Qty</th>
                <th style={{ width: '12%' }}>Unit</th>
                <th className="text-end" style={{ width: '15%' }}>Unit Price</th>
                <th className="text-end" style={{ width: '15%' }}>Amount</th>
                <th className="text-center" style={{ width: '8%' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {local.items.map((it, i) => {
                const product = products.find((p) => p.id === local.items[i].productId);
                return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      <select value={local.items[i].productId} onChange={(e) => handleItemChange(i, 'productId', e.target.value)}>
                        <option value="">-- Select --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                        ))}
                      </select>
                      <br />
                      <input type="text" value={local.items[i].description || ''} onChange={(e) => handleItemChange(i, 'description', e.target.value)} placeholder="Description" />
                    </td>
                    <td className="text-end">
                      <input type="number" step="0.01" value={local.items[i].qty || 0} onChange={(e) => handleItemChange(i, 'qty', e.target.value)} />
                    </td>
                    <td>
                      <UnitSelect value={local.items[i].unit || (product ? product.unit : '')} units={productUnits} onChange={(v) => handleItemChange(i, 'unit', v)} />
                    </td>
                    <td className="text-end">
                      <input type="number" step="0.01" value={local.items[i].unitPrice || 0} onChange={(e) => handleItemChange(i, 'unitPrice', e.target.value)} />
                    </td>
                    <td className="text-end">{formatCurrency(local.items[i].amount || 0)}</td>
                    <td className="text-center">
                      <button className="btn btn-outline btn-sm" onClick={() => removeItem(i)} disabled={!canWrite} style={{ color: '#dc2626' }}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="totals">
          <table className="table totals-table">
            <tr>
              <td className="text-end">Subtotal</td>
              <td className="text-end">{formatCurrency(subtotal)}</td>
            </tr>
            {local.discount > 0 && (
              <tr>
                <td className="text-end">Discount ({local.discountType === 'percent' ? local.discountPercent + '%' : ''})</td>
                <td className="text-end">-{formatCurrency(discount)}</td>
              </tr>
            )}
            {local.useVat && (
              <tr>
                <td className="text-end">VAT 7%</td>
                <td className="text-end">{formatCurrency(vat)}</td>
              </tr>
            )}
            <tr className="totals-border">
              <td className="text-end fw-bold">Total</td>
              <td className="text-end fw-bold">{formatCurrency(total)}</td>
            </tr>
          </table>
        </div>
      </div>
    </div>
  );
}

// ========== DELIVERY NOTES LIST ==========
function DeliveryNotesList({ notes, formatDateTH, onAdd, onEdit, onPrint, onIssue }) {
  const { can } = useAuth();
  const canCreate = can('delivery_notes', 'create');
  const canEdit = can('delivery_notes', 'edit');
  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Delivery Notes</div>
        {canCreate && (
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={18} /> Create Delivery Note
          </button>
        )}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Sales Order</th>
              <th>Status</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {notes.length === 0 ? (
              <tr><td colSpan={6} className="text-center text-muted">No delivery notes</td></tr>
            ) : (
              notes.map((dn) => (
                <tr key={dn.id}>
                  <td>{dn.no}</td>
                  <td>{formatDateTH(dn.dndate)}</td>
                  <td>{dn.customerName}</td>
                  <td>{dn.soNo || '—'}</td>
                  <td><span className={`badge ${dn.status === 'confirmed' || dn.status === 'issued' ? 'badge-confirmed' : dn.status === 'void' ? 'badge-cancelled' : 'badge-draft'}`}>{dn.status}</span></td>
                  <td className="text-center">
                    <ActionMenu items={[
                      {
                        label: 'Print',
                        icon: <Printer size={16} />,
                        onClick: () => onPrint(dn),
                      },
                      dn.status !== 'issued' && canEdit && {
                        label: 'Issue stock (ตัดสต็อก)',
                        icon: <Truck size={16} />,
                        onClick: () => onIssue(dn),
                      },
                      canEdit && {
                        label: 'Edit',
                        icon: <Edit size={16} />,
                        onClick: () => onEdit(dn),
                      },
                    ]} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ========== DELIVERY NOTE FORM ==========
function DeliveryNoteForm({ dn, customers, products, productUnits, salesOrders, invoices = [], onPickSource, formatDate, initialData, onSave, onCancel, handleChange, handleItemChange, addItem, removeItem, newDN, theme, docNoMode }) {
  const { can } = useAuth();
  const canWrite = dn ? can('delivery_notes', 'edit') : can('delivery_notes', 'create');
  const data = initialData || (dn || {
    customerId: '', dndate: formatDate(new Date()), soNo: '', projectName: '', referenceDoc: '', note: '', status: 'draft',
    items: [{ productName: '', productCode: '', unit: '', description: '', qty: 1 }],
  });
  const [local, setLocal] = useState(data);
  // New notes edit newDN directly, so read items from it.
  const items = initialData ? newDN.items : local.items;
  const customer = customers.find((c) => c.name === local.customerName || c.id === local.customerId);
  const isNew = !!initialData;

  const handleField = (field, value) => {
    setLocal({ ...local, [field]: value });
    handleChange(field, value);
  };

  // Sales order / invoice pickers: on a new note they fill in customer, items, etc.
  const handleSource = (field, value) => {
    if (!isNew || !onPickSource) return handleField(field, value);
    const draft = onPickSource({ [field]: value });
    setLocal({ ...local, ...draft });
  };

  return (
    <div className="page doc-theme" style={themeStyle(theme)}>
      <div className="page-header">
        <div className="page-title">{dn ? 'Edit Delivery Note' : 'Create Delivery Note'}</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            <ArrowLeft size={18} /> Back
          </button>
          {canWrite && (
            <button className="btn btn-success" onClick={onSave}>
              <Save size={18} /> Save Delivery Note
            </button>
          )}
        </div>
      </div>
      <div className="card">
        {!dn && docNoMode === 'manual' && (
          <div className="row-2" style={{ marginBottom: '1rem' }}>
            <div className="col">
              <label>Delivery Note Number</label>
              <input type="text" value={local.manualNo || ''} placeholder="เช่น DN-0001" onChange={(e) => handleField('manualNo', e.target.value)} />
            </div>
          </div>
        )}
        <div className="row-2">
          <div className="col">
            <label>Customer</label>
            <select value={local.customerId || ''} onChange={(e) => handleField('customerId', e.target.value)}>
              <option value="">-- Select Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="col">
            <label>Delivery Date</label>
            <input type="date" value={local.dndate} onChange={(e) => handleField('dndate', e.target.value)} />
          </div>
          <div className="col">
            <label>Sales Order No.</label>
            <select value={local.soNo || ''} onChange={(e) => handleSource('soNo', e.target.value)}>
              <option value="">-- Select SO --</option>
              {salesOrders.map((so) => (
                <option key={so.id} value={so.no}>{so.no} - {so.customerName}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Invoice No.</label>
            <select value={local.invoiceNo || ''} onChange={(e) => handleSource('invoiceNo', e.target.value)} disabled={!isNew}>
              <option value="">-- Select Invoice --</option>
              {invoices.map((inv) => (
                <option key={inv.id} value={inv.no}>{inv.no} - {inv.customerName}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Project Name</label>
            <input type="text" value={local.projectName || ''} onChange={(e) => handleField('projectName', e.target.value)} />
          </div>
          <div className="col">
            <label>Reference Document</label>
            <input type="text" value={local.referenceDoc || ''} onChange={(e) => handleField('referenceDoc', e.target.value)} />
          </div>
          <div className="col">
            <label>Note</label>
            <input type="text" value={local.note || ''} onChange={(e) => handleField('note', e.target.value)} />
          </div>
        </div>

        <div className="table-section" style={{ marginTop: '1.5rem' }}>
          <div className="table-header">
            <span>Items</span>
            {canWrite && (
              <button className="btn btn-outline btn-sm" onClick={addItem}>
                <Plus size={16} /> Add Item
              </button>
            )}
          </div>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>#</th>
                <th>Product / Description</th>
                <th style={{ width: '12%' }}>Unit</th>
                <th className="text-end" style={{ width: '10%' }}>Qty</th>
                <th className="text-center" style={{ width: '8%' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    <select value={it.productId || ''} onChange={(e) => handleItemChange(i, 'productId', e.target.value)} style={{ marginBottom: 4 }}>
                      <option value="">-- เลือกสินค้า (ตัดสต็อก) --</option>
                      {(products || []).map((p) => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                    </select>
                    <br />
                    <input type="text" value={it.productName || ''} onChange={(e) => handleItemChange(i, 'productName', e.target.value)} />
                    <br />
                    <input type="text" value={it.description || ''} onChange={(e) => handleItemChange(i, 'description', e.target.value)} placeholder="Description" />
                  </td>
                  <td>
                    <UnitSelect value={it.unit || ''} units={productUnits} onChange={(v) => handleItemChange(i, 'unit', v)} />
                  </td>
                  <td className="text-end">
                    <input type="number" step="0.01" value={it.qty || 0} onChange={(e) => handleItemChange(i, 'qty', e.target.value)} />
                  </td>
                  <td className="text-center">
                    <button className="btn btn-outline btn-sm" onClick={() => removeItem(i)} disabled={!canWrite} style={{ color: '#dc2626' }}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ========== DELIVERY NOTE PRINT ==========
function DeliveryNotePrint({ dn, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'delivery_note');
  return (
    <>
      <div className="print-toolbar no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <button className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={18} /> Back
        </button>
        <button className="btn btn-success" onClick={onPrint}>
          <Printer size={18} /> Print Document
        </button>
      </div>
      <DocCopies accent={accent}>
        <div className="doc-header">
          <div className="doc-header-left">
            {company.logoImage && <img src={company.logoImage} alt="Company Logo" className="doc-company-logo" />}
            <div className="doc-company">{company.name_th}</div>
            <div className="doc-address">{company.address_th}</div>
            <div className="doc-tax">Tax ID: {company.taxId}</div>
            <div className="section-divider"></div>
            <div className="doc-customer-label">ลูกค้า</div>
            <div className="doc-customer-name">{dn.customerName}</div>
          </div>
          <div className="doc-header-right">
            <div className="doc-title">ใบส่งของ</div>
            <div className="doc-title-en">Delivery Note</div>
            <div className="doc-no-label">เลขที่</div>
            <div className="doc-no-value">{dn.no}</div>
            <div className="doc-meta-row">
              <span className="doc-meta-label">วันที่ส่ง</span>
              <span className="doc-meta-value">{formatDateTH(dn.dndate)}</span>
            </div>
            <div className="doc-meta-row">
              <span className="doc-meta-label">ใบสั่งขาย</span>
              <span className="doc-meta-value">{dn.soNo || '—'}</span>
            </div>
          </div>
        </div>

        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th style={{ width: '12%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '12%' }}>จำนวน</th>
            </tr>
          </thead>
          <tbody>
            {dn.items.map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{it.productName}</td>
                <td>{it.unit}</td>
                <td className="text-end">{it.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="print-footer">
          <div className="signature-block">
            <div className="sig-party">ผู้รับของ</div>
            <div className="sig-line">ลายเซ็น</div>
            <div className="sig-line">วันที่</div>
          </div>
          <div className="signature-block">
            <div className="sig-party">ผู้ส่งของ</div>
            <div className="sig-line">ลายเซ็น</div>
            <div className="sig-line">วันที่</div>
          </div>
        </div>
      </DocCopies>
    </>
  );
}

export default App;
