import React, { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Settings, BookOpen, Users, ShoppingCart, DollarSign, Truck, FileText, Home, LogOut, BarChart3 } from 'lucide-react';
import { useAuth } from './AuthGate';
import { useI18n } from '../i18n/i18n';
import { routeModule } from '../data/users';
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
    icon: Home,
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: 'dashboard' },
      { key: 'user_manual', label: 'User Manual', icon: BookOpen, route: 'user_manual' },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: Settings,
    items: [
      { key: 'user_management', label: 'User Management', icon: Users, route: 'user_management' },
      { key: 'activity_log', label: 'Activity Log', icon: FileText, route: 'activity_log' },
      { key: 'company_settings', label: 'Company Settings', icon: Settings, route: 'company_settings' },
      { key: 'accounts', label: 'Chart of Accounts', icon: DollarSign, route: 'accounts' },
      { key: 'currencies', label: 'Currencies', icon: DollarSign, route: 'currencies' },
    ],
  },
  {
    key: 'journals',
    label: 'Journals',
    icon: BookOpen,
    items: [
      { key: 'journals', label: 'Journals', icon: BookOpen, route: 'journals' },
      { key: 'virtual_journals', label: 'Virtual Journals', icon: BookOpen, route: 'virtual_journals' },
      { key: 'ai_ocr_journal', label: 'AI OCR Journal', icon: BookOpen, route: 'ai_ocr_journal' },
    ],
  },
  {
    key: 'contacts',
    label: 'Contacts',
    icon: Users,
    items: [
      { key: 'contacts', label: 'Contacts', icon: Users, route: 'contacts' },
    ],
  },
  {
    key: 'inventory',
    label: 'Inventory',
    icon: ShoppingCart,
    items: [
      { key: 'inventory', label: 'Inventory / Products', icon: ShoppingCart, route: 'products' },
      { key: 'product_settings', label: 'Item Code & Categories', icon: Settings, route: 'product_settings' },
      { key: 'stock_issue_receive', label: 'Stock Issue/Receive', icon: ShoppingCart, route: 'stock' },
      { key: 'inventory_reports', label: 'Inventory Reports', icon: ShoppingCart, route: 'inventory_reports' },
    ],
  },
  {
    key: 'purchase',
    label: 'Purchase',
    icon: ShoppingCart,
    items: [
      { key: 'purchase_orders', label: 'Purchase Order', icon: ShoppingCart, route: 'purchase_orders' },
      { key: 'account_payables', label: 'Account Payables', icon: DollarSign, route: 'account_payables' },
    ],
  },
  {
    key: 'sales',
    label: 'Sales',
    icon: DollarSign,
    items: [
      { key: 'sales_receivables', label: 'Sales Receivables', icon: DollarSign, route: 'sales_receivables' },
      { key: 'quotations', label: 'Quotations', icon: DollarSign, route: 'quotations' },
      { key: 'sales_orders', label: 'Sales Orders', icon: DollarSign, route: 'sales_orders' },
      { key: 'invoices', label: 'Invoices', icon: FileText, route: 'invoices' },
      { key: 'receipts', label: 'Receipts', icon: FileText, route: 'receipts' },
      { key: 'delivery_notes', label: 'Delivery Notes', icon: Truck, route: 'delivery_notes' },
      { key: 'credit_debit_notes', label: 'Credit/Debit Notes', icon: DollarSign, route: 'credit_debit_notes' },
      { key: 'sales_report', label: 'Sales Report', icon: BarChart3, route: 'sales_report' },
    ],
  },
  {
    key: 'financial_statements',
    label: 'Financial Statements',
    icon: BarChart3,
    items: [
      { key: 'trial_balance', label: 'Trial Balance', icon: BarChart3, route: 'trial_balance' },
      { key: 'cash_flow', label: 'Cash Flow', icon: BarChart3, route: 'cash_flow' },
      { key: 'profit_loss', label: 'Profit & Loss', icon: BarChart3, route: 'profit_loss' },
      { key: 'balance_sheet', label: 'Balance Sheet', icon: BarChart3, route: 'balance_sheet' },
    ],
  },
];

const SidebarMenu = ({ activeRoute, onRouteChange, pendingCounts = {}, groupPendingCounts = {}, pendingColors = {} }) => {
  const { user, can, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  // Hide admin-only items, and module items the user has no View right for.
  const visibleGroups = SIDEBAR_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      (item.route !== 'user_management' || user?.role === 'admin') &&
      can(routeModule(item.route), 'view')),
  })).filter((group) => group.items.length > 0);
  const isGroupActive = (group) =>
    group.items.some((item) => item.route === activeRoute);

  // Inventory group is open on load so Inventory / Products is visible straight away.
  const [openGroup, setOpenGroup] = useState('inventory');
  const firstRender = useRef(true);

  // When the route changes, open the group that contains it (skip the first render).
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const g = visibleGroups.find(isGroupActive);
    if (g) setOpenGroup(g.key);
  }, [activeRoute]);

  const toggleGroup = (key) => {
    setOpenGroup(openGroup === key ? null : key);
  };

  return (
    <aside className="sidebar-menu">
      <div className="sidebar-brand">
        <div className="brand-text">Easy-Flow</div>
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'th' : 'en')}
          title={t('Switch language')}
          aria-label={t('Switch language')}
          style={{ marginTop: 6, fontSize: 12, padding: '2px 10px', borderRadius: 12, border: '1px solid currentColor', background: 'transparent', color: 'inherit', cursor: 'pointer' }}
        >
          {lang === 'en' ? 'ไทย / TH' : 'English / EN'}
        </button>
      </div>
      {visibleGroups.map((group) => {
        const active = isGroupActive(group);
        return (
          <div key={group.key} className="sidebar-group">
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
          </div>
        );
      })}

      <div className="sidebar-footer">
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
      </div>
    </aside>
  );
};

export default SidebarMenu;
