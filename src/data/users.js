// Roles: 'admin' has full access and can manage users; 'staff' gets the rights set per user.
export const ROLES = {
  superuser: 'Superuser',
  admin: 'Admin',
  staff: 'Staff',
};

// Modules that can be restricted per user.
export const MODULES = [
  { key: 'sales_orders', label: 'Sales Orders' },
  { key: 'quotations', label: 'Quotations' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'receipts', label: 'Receipts' },
  { key: 'delivery_notes', label: 'Delivery Notes' },
  { key: 'credit_debit_notes', label: 'Credit/Debit Notes' },
  { key: 'purchase_orders', label: 'Purchase Orders' },
  { key: 'account_payables', label: 'Account Payables' },
  { key: 'contacts', label: 'Contacts' },
  { key: 'products', label: 'Inventory / Products' },
  { key: 'stock', label: 'Stock Issue / Receive' },
  { key: 'accounts', label: 'Chart of Accounts' },
  { key: 'journals', label: 'Journals' },
  { key: 'currencies', label: 'Currencies' },
  { key: 'payroll', label: 'Payroll (เงินเดือน)' },
  { key: 'production_cost', label: 'Production Costing (ต้นทุนการผลิต)' },
  { key: 'company_settings', label: 'Company Settings' },
];

export const ACTIONS = ['view', 'create', 'edit', 'delete'];
export const ACTION_LABELS = {
  view: 'ดู (View)',
  create: 'เพิ่ม (Create)',
  edit: 'แก้ไข (Edit)',
  delete: 'ลบ (Delete)',
};

// Maps an app route to the module that controls it. Routes not listed are unrestricted.
export function routeModule(route) {
  if (!route) return null;
  if (route.startsWith('sales_order')) return 'sales_orders';
  if (route.startsWith('quotation')) return 'quotations';
  if (route.startsWith('invoice') || route === 'sales_receivables') return 'invoices';
  if (route.startsWith('receipt')) return 'receipts';
  if (route.startsWith('delivery_note')) return 'delivery_notes';
  if (route.startsWith('credit_debit')) return 'credit_debit_notes';
  if (route === 'purchase_orders' || route === 'payment_orders' || route === 'payment_receipts' || route === 'cheque_register') return 'purchase_orders';
  // Withholding tax records follow the Account Payables right.
  if (route === 'wht_records') return 'account_payables';
  // Payroll follows its own right; its settings follow the Company Settings right.
  if (route === 'payroll') return 'payroll';
  if (route === 'payroll_settings') return 'company_settings';
  if (route === 'account_payables') return 'account_payables';
  if (route === 'contacts') return 'contacts';
  if (route.startsWith('product') || route === 'inventory_reports') return 'products';
  if (route === 'stock') return 'stock';
  if (route === 'accounts') return 'accounts';
  if (route === 'journals' || route === 'virtual_journals' || route === 'ai_ocr_journal') return 'journals';
  // Financial statements are built from the journals, so they follow the Journals right.
  if (['trial_balance', 'cash_flow', 'profit_loss', 'balance_sheet', 'financial_ratios', 'bank_reconciliation'].includes(route)) return 'journals';
  // VAT reports: output VAT follows the Invoices right, input VAT follows the Account Payables right.
  if (route === 'vat_output_report' || route === 'vat_pp30') return 'invoices';
  if (route === 'vat_input_report') return 'account_payables';
  // Production costing: cost of each production lot (materials, labour, overhead).
  if (route === 'production_lots' || route === 'production_overhead') return 'production_cost';
  if (route === 'currencies') return 'currencies';
  if (route === 'company_settings') return 'company_settings';
  return null;
}

const allOn = (value) => Object.fromEntries(
  MODULES.map((m) => [m.key, Object.fromEntries(ACTIONS.map((a) => [a, value(a)]))])
);

// Default rights for a new staff user: view, create and edit, but no delete.
export const STAFF_PRESET = allOn((a) => a !== 'delete');
export const READ_ONLY_PRESET = allOn((a) => a === 'view');
export const FULL_PRESET = allOn(() => true);

// Effective rights. Admins always have full access; staff use their saved rights,
// falling back to the staff preset for anything not saved.
export function resolvePermissions(user) {
  if (user?.role === 'admin' || user?.role === 'superuser') return FULL_PRESET;
  const saved = user?.permissions || {};
  return Object.fromEntries(
    MODULES.map((m) => [m.key, {
      ...STAFF_PRESET[m.key],
      ...(saved[m.key] || {}),
    }])
  );
}

export function can(permissions, module, action) {
  if (!module) return true;
  return !!permissions?.[module]?.[action];
}

// Used when no users have been saved yet.
export const DEFAULT_USERS = [
  { id: 1, username: 'admin', password: 'admin1234', displayName: 'Administrator', role: 'admin', active: true },
];
