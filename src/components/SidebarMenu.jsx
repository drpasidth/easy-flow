import React, { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Settings, BookOpen, Users, ShoppingCart, DollarSign, Truck, FileText, Home, LogOut, BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from './AuthGate';
import { useI18n } from '../i18n/i18n';
import { routeModule } from '../data/users';
import ThemeSelector from './ThemeSelector';
import SupportMessageModal from './SupportMessageModal';
import './SidebarMenu.css';

const ICONS = {
  dashboard: LayoutDashboard,
  home: Home,
  user_management: Users,
  activity_log: FileText,
  company_settings: Settings,
  accounts: DollarSign,
  currencies: DollarSign,
  journals: BookOpen,
  virtual_journals: BookOpen,
  ai_ocr_journal: BookOpen,
  contacts: Users,
  inventory: ShoppingCart,
  stock_issue_receive: ShoppingCart,
  inventory_reports: ShoppingCart,
  sales: DollarSign,
  sales_receivables: DollarSign,
  quotations: DollarSign,
  sales_orders: DollarSign,
  delivery_notes: Truck,
  sales_history: DollarSign,
  sales_report: BarChart3,
  credit_debit_notes: DollarSign,
};

const SIDEBAR_GROUPS = [
  {
    key: 'home',
    label: 'Home',
    shortLabel: 'Home',
    icon: Home,
    items: [
      { key: 'dashboard', label: 'Dashboard', shortLabel: 'Dash', icon: LayoutDashboard, route: 'dashboard' },
      { key: 'user_manual', label: 'User Manual', shortLabel: 'Manual', icon: BookOpen, route: 'user_manual' },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: Settings,
    items: [
      { key: 'user_management', label: 'User Management', shortLabel: 'Users', icon: Users, route: 'user_management' },
      { key: 'activity_log', label: 'Activity Log', shortLabel: 'Activity', icon: FileText, route: 'activity_log' },
      { key: 'company_settings', label: 'Company Settings', shortLabel: 'Company', icon: Settings, route: 'company_settings' },
      { key: 'accounts', label: 'Chart of Accounts', shortLabel: 'Accounts', icon: DollarSign, route: 'accounts' },
      { key: 'currencies', label: 'Currencies', shortLabel: 'Currency', icon: DollarSign, route: 'currencies' },
      { key: 'payroll_settings', label: 'Payroll Settings (ภาษี/ลดหย่อน)', shortLabel: 'Payroll', icon: Settings, route: 'payroll_settings' },
    ],
  },
  {
    key: 'journals',
    label: 'Journals',
    shortLabel: 'Journals',
    icon: BookOpen,
    items: [
      { key: 'journals', label: 'Journals', shortLabel: 'Journals', icon: BookOpen, route: 'journals' },
      { key: 'virtual_journals', label: 'Virtual Journals', shortLabel: 'Virtual', icon: BookOpen, route: 'virtual_journals' },
      { key: 'ai_ocr_journal', label: 'AI-OCR', shortLabel: 'AI-OCR', icon: BookOpen, route: 'ai_ocr_journal' },
        ],
  },
  {
    key: 'contacts',
    label: 'Contacts',
    shortLabel: 'Contacts',
    icon: Users,
    items: [
      { key: 'contacts', label: 'Contacts', shortLabel: 'Contacts', icon: Users, route: 'contacts' },
    ],
  },
  {
    key: 'inventory',
    label: 'Inventory',
    shortLabel: 'Inventory',
    icon: ShoppingCart,
    items: [
      { key: 'inventory', label: 'Inventory / Products', shortLabel: 'Products', icon: ShoppingCart, route: 'products' },
      { key: 'product_settings', label: 'Item Code & Categories', shortLabel: 'Categories', icon: Settings, route: 'product_settings' },
      { key: 'stock_issue_receive', label: 'Stock Issue/Receive', shortLabel: 'Stock', icon: ShoppingCart, route: 'stock' },
      { key: 'inventory_reports', label: 'Inventory Reports', shortLabel: 'Reports', icon: ShoppingCart, route: 'inventory_reports' },
    ],
  },
  {
    key: 'purchase',
    label: 'Purchase',
    shortLabel: 'Purchase',
    icon: ShoppingCart,
    items: [
      { key: 'purchase_orders', label: 'Purchase Order', shortLabel: 'PO', icon: ShoppingCart, route: 'purchase_orders' },
      { key: 'account_payables', label: 'Account Payables', shortLabel: 'Payables', icon: DollarSign, route: 'account_payables' },
    ],
  },
  {
    key: 'financial_management',
    label: 'บริหารการเงิน',
    shortLabel: 'Finance',
    icon: DollarSign,
    items: [
      { key: 'payment_orders', label: 'Payment Order (ใบสั่งจ่าย)', shortLabel: 'Payment', icon: FileText, route: 'payment_orders' },
      { key: 'payment_receipts', label: 'Receipt (ใบรับเงิน)', shortLabel: 'Receipt', icon: FileText, route: 'payment_receipts' },
      { key: 'cheque_register', label: 'ทะเบียนเช็ครับ (Cheque Register)', shortLabel: 'Cheques', icon: FileText, route: 'cheque_register' },
      { key: 'payroll', label: 'เงินเดือน (Payroll)', shortLabel: 'Payroll', icon: Users, route: 'payroll' },
    ],
  },
  {
    key: 'sales',
    label: 'Sales',
    shortLabel: 'Sales',
    icon: DollarSign,
    items: [
      { key: 'sales_receivables', label: 'Sales Receivables', shortLabel: 'Receiv.', icon: DollarSign, route: 'sales_receivables' },
      { key: 'quotations', label: 'Quotations', shortLabel: 'Quotes', icon: DollarSign, route: 'quotations' },
      { key: 'sales_orders', label: 'Sales Orders', shortLabel: 'SO', icon: DollarSign, route: 'sales_orders' },
      { key: 'invoices', label: 'Invoices', shortLabel: 'Invoices', icon: FileText, route: 'invoices' },
      { key: 'receipts', label: 'Receipts', shortLabel: 'Receipts', icon: FileText, route: 'receipts' },
      { key: 'delivery_notes', label: 'Delivery Notes', shortLabel: 'Delivery', icon: Truck, route: 'delivery_notes' },
      { key: 'credit_debit_notes', label: 'Credit/Debit Notes', shortLabel: 'C/D Notes', icon: DollarSign, route: 'credit_debit_notes' },
      { key: 'sales_report', label: 'Sales Report', shortLabel: 'Report', icon: BarChart3, route: 'sales_report' },
    ],
  },
  {
    key: 'financial_statements',
    label: 'Financial Statements',
    shortLabel: 'Financial',
    icon: BarChart3,
    items: [
      { key: 'trial_balance', label: 'Trial Balance', shortLabel: 'Trial Bal', icon: BarChart3, route: 'trial_balance' },
      { key: 'cash_flow', label: 'Cash Flow', shortLabel: 'Cash Flow', icon: BarChart3, route: 'cash_flow' },
      { key: 'profit_loss', label: 'Profit & Loss', shortLabel: 'P&L', icon: BarChart3, route: 'profit_loss' },
      { key: 'balance_sheet', label: 'Balance Sheet', shortLabel: 'Bal Sheet', icon: BarChart3, route: 'balance_sheet' },
      { key: 'financial_ratios', label: 'Financial Ratios', shortLabel: 'Ratios', icon: BarChart3, route: 'financial_ratios' },
      { key: 'bank_reconciliation', label: 'Bank Reconciliation', shortLabel: 'Bank Rec', icon: BarChart3, route: 'bank_reconciliation' },
    ],
  },
  {
    key: 'tax',
    label: 'Tax',
    shortLabel: 'Tax',
    icon: FileText,
    items: [
      { key: 'vat_output_report', label: 'Output VAT (ภาษีขาย)', shortLabel: 'Output VAT', icon: FileText, route: 'vat_output_report' },
      { key: 'vat_input_report', label: 'Input VAT (ภาษีซื้อ)', shortLabel: 'Input VAT', icon: FileText, route: 'vat_input_report' },
      { key: 'vat_pp30', label: 'ภ.พ.30 (สรุปยอด VAT)', shortLabel: 'PP.30', icon: FileText, route: 'vat_pp30' },
      { key: 'wht_records', label: 'หัก ณ ที่จ่าย (WHT)', shortLabel: 'WHT', icon: FileText, route: 'wht_records' },
    ],
  },
  {
    key: 'production_costing',
    label: 'Production Costing (ต้นทุนการผลิต)',
    shortLabel: 'Prod. Cost',
    icon: Settings,
    items: [
      { key: 'production_lots', label: 'Production Lots (ล็อตการผลิต)', shortLabel: 'Lots', icon: Settings, route: 'production_lots' },
      { key: 'production_overhead', label: 'Overhead Settings (ตั้งค่า Overhead)', shortLabel: 'Overhead', icon: Settings, route: 'production_overhead' },
    ],
  },
];

const SidebarMenu = ({ activeRoute, onRouteChange, pendingCounts = {}, groupPendingCounts = {}, pendingColors = {}, company = null }) => {
  const { user, can, logout } = useAuth();
  // Superuser sees an Admin button that opens the admin page (User Management).
  const isSuperuser = user?.role === 'superuser';
  const goAdmin = () => onRouteChange('admin_panel');
  const { t, lang, setLang } = useI18n();
  // Company name and logo from Company Settings (shown at the top of the menu).
  const companyName = (lang === 'th' ? (company?.name_th || company?.name_en) : (company?.name_en || company?.name_th)) || '';
  const companyLogo = company?.logoImage || '';
  // Hide admin-only items, and module items the user has no View right for.
  const visibleGroups = SIDEBAR_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      (item.route !== 'user_management' || user?.role === 'admin' || user?.role === 'superuser') &&
      can(routeModule(item.route), 'view')),
  })).filter((group) => group.items.length > 0);
  const isGroupActive = (group) =>
    group.items.some((item) => item.route === activeRoute);

  // Inventory group is open on load so Inventory / Products is visible straight away.
  const [openGroup, setOpenGroup] = useState('inventory');
  const firstRender = useRef(true);
  const [collapsed, setCollapsed] = useState(false);

  // When the route changes, open the group that contains it (skip the first render).
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const g = visibleGroups.find(isGroupActive);
    if (g) setOpenGroup(g.key);
  }, [activeRoute]);

  const toggleGroup = (key) => {
    setOpenGroup(openGroup === key ? null : key);
  };

  const sidebarWidth = collapsed ? 72 : 260;

  // Message box opened from the "Developed by PS Evolution" credit at the bottom of the sidebar.
  const [supportOpen, setSupportOpen] = useState(false);

  // Tenant name for the logged-in user: the tenant record saved with the same username.
  const [tenantName, setTenantName] = useState('');
  useEffect(() => {
    if (!user?.username) { setTenantName(''); return; }
    let cancelled = false;
    fetch('/api/collections/tenants')
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => {
        if (cancelled) return;
        const list = res?.exists && Array.isArray(res.data) ? res.data : [];
        const mine = list.find((t) => t.username === user.username);
        setTenantName(mine?.company || '');
      })
      .catch(() => { if (!cancelled) setTenantName(''); });
    return () => { cancelled = true; };
  }, [user?.username]);

  return (
    <>
    <aside className="sidebar-menu" style={{ width: sidebarWidth }}>
      {(companyName || companyLogo || tenantName) && (
        <div
          className="sidebar-company"
          title={companyName || tenantName}
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: collapsed ? '10px 8px 0' : '12px 16px 0', minWidth: 0 }}
        >
          {companyLogo && (
            <img
              src={companyLogo}
              alt="Company logo"
              style={{ width: collapsed ? 40 : 36, height: collapsed ? 40 : 36, objectFit: 'contain', borderRadius: 6, background: '#fff', flexShrink: 0 }}
            />
          )}
          {!collapsed && (
            <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', wordBreak: 'break-word' }}>
              {companyName || tenantName}
            </div>
          )}
        </div>
      )}
      <div className="sidebar-brand">
        {!collapsed && <div className="brand-text">Easy-Flow</div>}
        <div className="brand-actions">
          {!collapsed && (
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'th' : 'en')}
              title={t('Switch language')}
              aria-label={t('Switch language')}
              style={{ fontSize: 12, padding: '2px 10px', borderRadius: 12, border: '1px solid currentColor', background: 'transparent', color: 'inherit', cursor: 'pointer' }}
            >
              {lang === 'en' ? 'ไทย / TH' : 'English / EN'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? t('Expand menu') : t('Collapse menu')}
            aria-label={collapsed ? t('Expand menu') : t('Collapse menu')}
            className="sidebar-toggle"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </div>
      {visibleGroups.map((group) => {
        const active = isGroupActive(group);
        return (
          <div key={group.key} className="sidebar-group">
            {!collapsed ? (
              // Expanded mode
              <>
                <div
                  className={`sidebar-group-label ${active ? 'active' : ''} ${openGroup === group.key ? 'open' : ''}`}
                  onClick={() => toggleGroup(group.key)}
                  tabIndex={0}
                  role="button"
                  onKeyDown={(e) => { if (e.key === 'Enter') toggleGroup(group.key); }}
                >
                  <group.icon className="sidebar-icon" size={16} />
                  {t(group.label)}
                  {groupPendingCounts[group.key] > 0 && (
                    <span
                      className="sidebar-badge"
                      title={`${groupPendingCounts[group.key]} pending`}
                      style={{ marginLeft: 'auto', borderRadius: 10, padding: '0 7px', fontSize: 11, fontWeight: 600, lineHeight: '18px', ...(pendingColors[group.key] || { background: '#dc2626', color: '#fff' }) }}
                    >
                      {groupPendingCounts[group.key]}
                    </span>
                  )}
                </div>
                {openGroup === group.key && (
                  <div className="sidebar-items">
                    {group.items.map((item) => {
                      const itemActive = item.route === activeRoute;
                      return (
                        <div
                          key={item.key}
                          className={`sidebar-item ${itemActive ? 'active' : ''}`}
                          onClick={() => onRouteChange(item.route)}
                          tabIndex={0}
                          role="button"
                          onKeyDown={(e) => { if (e.key === 'Enter') onRouteChange(item.route); }}
                        >
                          <item.icon className="sidebar-item-icon" size={14} />
                          {t(item.label)}
                          {pendingCounts[item.route] > 0 && (
                            <span
                              className="sidebar-badge"
                              title={`${pendingCounts[item.route]} pending`}
                              style={{ marginLeft: 'auto', borderRadius: 10, padding: '0 7px', fontSize: 11, fontWeight: 600, lineHeight: '18px', ...(pendingColors[item.route] || { background: '#dc2626', color: '#fff' }) }}
                            >
                              {pendingCounts[item.route]}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              // Collapsed mode - show items as icon + short label beneath
              <div className="sidebar-collapsed-group">
                {group.items.map((item) => {
                  const itemActive = item.route === activeRoute;
                  return (
                    <div
                      key={item.key}
                      className={`sidebar-collapsed-item ${itemActive ? 'active' : ''}`}
                      onClick={() => onRouteChange(item.route)}
                      tabIndex={0}
                      role="button"
                      onKeyDown={(e) => { if (e.key === 'Enter') onRouteChange(item.route); }}
                      title={t(item.label)}
                    >
                      <item.icon className="sidebar-collapsed-icon" size={20} />
                      <span className="sidebar-collapsed-label">{t(item.shortLabel)}</span>
                      {pendingCounts[item.route] > 0 && (
                        <span
                          className="sidebar-badge"
                          title={`${pendingCounts[item.route]} pending`}
                          style={{ borderRadius: 10, padding: '0 6px', fontSize: 10, fontWeight: 600, lineHeight: '16px', ...(pendingColors[item.route] || { background: '#dc2626', color: '#fff' }) }}
                        >
                          {pendingCounts[item.route]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <div className="sidebar-footer">
        {!collapsed ? (
          <>
            <div className="sidebar-theme-selector" style={{ padding: '0 1rem 0.5rem' }}>
              <ThemeSelector />
            </div>
            {isSuperuser && (
              <div
                className={`sidebar-item ${activeRoute === 'admin_panel' ? 'active' : ''}`}
                onClick={goAdmin}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => { if (e.key === 'Enter') goAdmin(); }}
              >
                <Users className="sidebar-item-icon" size={14} />
                Admin
              </div>
            )}
            <div
              className="sidebar-item"
              onClick={logout}
              tabIndex={0}
              role="button"
              title={`Log out ${user?.displayName || user?.username || ''}`}
              onKeyDown={(e) => { if (e.key === 'Enter') logout(); }}
            >
              <LogOut className="sidebar-item-icon" size={14} />
              {t('Log out')}{user?.username ? ` (${user.username})` : ''}
            </div>
            <div className="sidebar-credit">
              <div>Developed by PS Evolution @ Copyright 2027</div>
              <button type="button" className="sidebar-credit-email" onClick={() => setSupportOpen(true)}>
                psevolutionth@gmail.com
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="sidebar-theme-selector" style={{ padding: '0.5rem 0.25rem' }}>
              <ThemeSelector compact />
            </div>
            {isSuperuser && (
              <div
                className={`sidebar-collapsed-item ${activeRoute === 'admin_panel' ? 'active' : ''}`}
                onClick={goAdmin}
                tabIndex={0}
                role="button"
                title="Admin"
                onKeyDown={(e) => { if (e.key === 'Enter') goAdmin(); }}
              >
                <Users className="sidebar-collapsed-icon" size={20} />
                <span className="sidebar-collapsed-label">Admin</span>
              </div>
            )}
            <div
              className="sidebar-collapsed-item"
              onClick={logout}
              tabIndex={0}
              role="button"
              title={t('Log out')}
              onKeyDown={(e) => { if (e.key === 'Enter') logout(); }}
            >
              <LogOut className="sidebar-collapsed-icon" size={20} />
              <span className="sidebar-collapsed-label">{t('Logout')}</span>
            </div>
          </>
        )}
      </div>
    </aside>
    {supportOpen && (
      <SupportMessageModal defaultName={user?.displayName || user?.username || ''} onClose={() => setSupportOpen(false)} />
    )}
    </>
  );
};

export default SidebarMenu;
