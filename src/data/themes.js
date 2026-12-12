// Theme definitions for the app
// Each theme defines CSS custom properties (variables)

export const THEMES = {
  'black': {
    name: 'Black',
    nameTh: 'ดำ',
    icon: '⬛',
    vars: {
      // Core colors
      '--accent': '#ffffff',
      '--accent-hover': '#e0e0e0',
      '--bg': '#000000',
      '--card': '#111111',
      '--text': '#ffffff',
      '--muted': '#888888',
      '--border': '#333333',
      '--success': '#4ade80',
      '--danger': '#f87171',
      '--warning': '#fbbf24',
      '--info': '#60a5fa',
      
      // Sidebar
      '--sidebar-bg': '#0a0a0a',
      '--sidebar-border': '#222222',
      '--sidebar-text': '#ffffff',
      '--sidebar-muted': '#888888',
      '--sidebar-hover': '#1a1a1a',
      '--sidebar-active': '#2a2a2a',
      '--sidebar-icon': '#888888',
      '--sidebar-icon-active': '#ffffff',
      '--sidebar-badge-bg': '#ffffff',
      '--sidebar-badge-text': '#000000',
      
      // Brand
      '--brand-text': '#ffffff',
      '--brand-border': '#333333',
      
      // Inputs
      '--input-bg': '#1a1a1a',
      '--input-border': '#333333',
      '--input-focus-border': '#ffffff',
      '--input-focus-ring': 'rgba(255, 255, 255, 0.1)',
      
      // Buttons
      '--btn-primary-bg': '#ffffff',
      '--btn-primary-text': '#000000',
      '--btn-primary-hover': '#e0e0e0',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#333333',
      '--btn-outline-text': '#ffffff',
      '--btn-outline-hover': '#1a1a1a',
      
      // Tables
      '--table-header-bg': '#111111',
      '--table-header-text': '#888888',
      '--table-row-hover': '#1a1a1a',
      '--table-border': '#333333',
      
      // Cards
      '--card-border': '#333333',
      '--card-shadow': '0 1px 3px rgba(0, 0, 0, 0.5)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(0, 0, 0, 0.8)',
      '--modal-bg': '#111111',
      '--modal-border': '#333333',
      
      // Scrollbar
      '--scrollbar-track': '#0a0a0a',
      '--scrollbar-thumb': '#333333',
      '--scrollbar-thumb-hover': '#444444',
    }
  },
  
  'white': {
    name: 'White',
    nameTh: 'ขาว',
    icon: '⬜',
    vars: {
      // Core colors
      '--accent': '#000000',
      '--accent-hover': '#333333',
      '--bg': '#ffffff',
      '--card': '#ffffff',
      '--text': '#000000',
      '--muted': '#666666',
      '--border': '#e0e0e0',
      '--success': '#16a34a',
      '--danger': '#dc2626',
      '--warning': '#f59e0b',
      '--info': '#2563eb',
      
      // Sidebar
      '--sidebar-bg': '#ffffff',
      '--sidebar-border': '#e0e0e0',
      '--sidebar-text': '#000000',
      '--sidebar-muted': '#666666',
      '--sidebar-hover': '#f5f5f5',
      '--sidebar-active': '#eeeeee',
      '--sidebar-icon': '#666666',
      '--sidebar-icon-active': '#000000',
      '--sidebar-badge-bg': '#000000',
      '--sidebar-badge-text': '#ffffff',
      
      // Brand
      '--brand-text': '#000000',
      '--brand-border': '#e0e0e0',
      
      // Inputs
      '--input-bg': '#ffffff',
      '--input-border': '#e0e0e0',
      '--input-focus-border': '#000000',
      '--input-focus-ring': 'rgba(0, 0, 0, 0.1)',
      
      // Buttons
      '--btn-primary-bg': '#000000',
      '--btn-primary-text': '#ffffff',
      '--btn-primary-hover': '#333333',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#e0e0e0',
      '--btn-outline-text': '#000000',
      '--btn-outline-hover': '#f5f5f5',
      
      // Tables
      '--table-header-bg': '#f5f5f5',
      '--table-header-text': '#666666',
      '--table-row-hover': '#fafafa',
      '--table-border': '#e0e0e0',
      
      // Cards
      '--card-border': '#e0e0e0',
      '--card-shadow': '0 1px 3px rgba(0, 0, 0, 0.1)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(0, 0, 0, 0.5)',
      '--modal-bg': '#ffffff',
      '--modal-border': '#e0e0e0',
      
      // Scrollbar
      '--scrollbar-track': '#f5f5f5',
      '--scrollbar-thumb': '#cccccc',
      '--scrollbar-thumb-hover': '#bbbbbb',
    }
  },
  
  'blue': {
    name: 'Blue',
    nameTh: 'น้ำเงิน',
    icon: '🔵',
    vars: {
      // Core colors
      '--accent': '#2563eb',
      '--accent-hover': '#1d4ed8',
      '--bg': '#eff6ff',
      '--card': '#ffffff',
      '--text': '#1e293b',
      '--muted': '#64748b',
      '--border': '#bfdbfe',
      '--success': '#16a34a',
      '--danger': '#dc2626',
      '--warning': '#f59e0b',
      '--info': '#0ea5e9',
      
      // Sidebar
      '--sidebar-bg': '#1e3a5f',
      '--sidebar-border': '#1e40a0',
      '--sidebar-text': '#ffffff',
      '--sidebar-muted': '#93c5fd',
      '--sidebar-hover': 'rgba(255, 255, 255, 0.1)',
      '--sidebar-active': 'rgba(255, 255, 255, 0.15)',
      '--sidebar-icon': '#93c5fd',
      '--sidebar-icon-active': '#ffffff',
      '--sidebar-badge-bg': '#ffffff',
      '--sidebar-badge-text': '#1e3a5f',
      
      // Brand
      '--brand-text': '#ffffff',
      '--brand-border': 'rgba(255, 255, 255, 0.2)',
      
      // Inputs
      '--input-bg': '#ffffff',
      '--input-border': '#bfdbfe',
      '--input-focus-border': '#2563eb',
      '--input-focus-ring': 'rgba(37, 99, 235, 0.15)',
      
      // Buttons
      '--btn-primary-bg': '#2563eb',
      '--btn-primary-text': '#ffffff',
      '--btn-primary-hover': '#1d4ed8',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#bfdbfe',
      '--btn-outline-text': '#2563eb',
      '--btn-outline-hover': '#eff6ff',
      
      // Tables
      '--table-header-bg': '#dbeafe',
      '--table-header-text': '#1e40af',
      '--table-row-hover': '#eff6ff',
      '--table-border': '#bfdbfe',
      
      // Cards
      '--card-border': '#bfdbfe',
      '--card-shadow': '0 1px 3px rgba(37, 99, 235, 0.1)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(30, 58, 95, 0.7)',
      '--modal-bg': '#ffffff',
      '--modal-border': '#bfdbfe',
      
      // Scrollbar
      '--scrollbar-track': '#dbeafe',
      '--scrollbar-thumb': '#93c5fd',
      '--scrollbar-thumb-hover': '#60a5fa',
    }
  },
  
  'natural-green': {
    name: 'Natural Green',
    nameTh: 'เขียวธรรมชาติ',
    icon: '🌿',
    vars: {
      // Core colors
      '--accent': '#16a34a',
      '--accent-hover': '#15803d',
      '--bg': '#f0fdf4',
      '--card': '#ffffff',
      '--text': '#14532d',
      '--muted': '#658369',
      '--border': '#bbf7d0',
      '--success': '#16a34a',
      '--danger': '#dc2626',
      '--warning': '#f59e0b',
      '--info': '#0ea5e9',
      
      // Sidebar
      '--sidebar-bg': '#14532d',
      '--sidebar-border': '#166534',
      '--sidebar-text': '#ffffff',
      '--sidebar-muted': '#86efac',
      '--sidebar-hover': 'rgba(255, 255, 255, 0.1)',
      '--sidebar-active': 'rgba(255, 255, 255, 0.15)',
      '--sidebar-icon': '#86efac',
      '--sidebar-icon-active': '#ffffff',
      '--sidebar-badge-bg': '#ffffff',
      '--sidebar-badge-text': '#14532d',
      
      // Brand
      '--brand-text': '#ffffff',
      '--brand-border': 'rgba(255, 255, 255, 0.2)',
      
      // Inputs
      '--input-bg': '#ffffff',
      '--input-border': '#bbf7d0',
      '--input-focus-border': '#16a34a',
      '--input-focus-ring': 'rgba(22, 163, 74, 0.15)',
      
      // Buttons
      '--btn-primary-bg': '#16a34a',
      '--btn-primary-text': '#ffffff',
      '--btn-primary-hover': '#15803d',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#bbf7d0',
      '--btn-outline-text': '#16a34a',
      '--btn-outline-hover': '#f0fdf4',
      
      // Tables
      '--table-header-bg': '#dcfce7',
      '--table-header-text': '#166534',
      '--table-row-hover': '#f0fdf4',
      '--table-border': '#bbf7d0',
      
      // Cards
      '--card-border': '#bbf7d0',
      '--card-shadow': '0 1px 3px rgba(22, 163, 74, 0.1)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(20, 83, 45, 0.7)',
      '--modal-bg': '#ffffff',
      '--modal-border': '#bbf7d0',
      
      // Scrollbar
      '--scrollbar-track': '#dcfce7',
      '--scrollbar-thumb': '#86efac',
      '--scrollbar-thumb-hover': '#4ade80',
    }
  },
  
  'earth-tone': {
    name: 'Earth Tone',
    nameTh: 'สีดิน',
    icon: '🟤',
    vars: {
      // Core colors
      '--accent': '#a16207',
      '--accent-hover': '#854d0e',
      '--bg': '#fdf8f3',
      '--card': '#ffffff',
      '--text': '#43302e',
      '--muted': '#a89383',
      '--border': '#fde68a',
      '--success': '#16a34a',
      '--danger': '#dc2626',
      '--warning': '#f59e0b',
      '--info': '#0ea5e9',
      
      // Sidebar
      '--sidebar-bg': '#57534e',
      '--sidebar-border': '#78716c',
      '--sidebar-text': '#fafaf9',
      '--sidebar-muted': '#d6d3d1',
      '--sidebar-hover': 'rgba(250, 250, 249, 0.1)',
      '--sidebar-active': 'rgba(250, 250, 249, 0.15)',
      '--sidebar-icon': '#d6d3d1',
      '--sidebar-icon-active': '#fafaf9',
      '--sidebar-badge-bg': '#fafaf9',
      '--sidebar-badge-text': '#57534e',
      
      // Brand
      '--brand-text': '#fafaf9',
      '--brand-border': 'rgba(250, 250, 249, 0.2)',
      
      // Inputs
      '--input-bg': '#ffffff',
      '--input-border': '#e7e5e4',
      '--input-focus-border': '#a16207',
      '--input-focus-ring': 'rgba(161, 98, 7, 0.15)',
      
      // Buttons
      '--btn-primary-bg': '#a16207',
      '--btn-primary-text': '#ffffff',
      '--btn-primary-hover': '#854d0e',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#e7e5e4',
      '--btn-outline-text': '#a16207',
      '--btn-outline-hover': '#fdf8f3',
      
      // Tables
      '--table-header-bg': '#f5f5f4',
      '--table-header-text': '#78716c',
      '--table-row-hover': '#fdf8f3',
      '--table-border': '#e7e5e4',
      
      // Cards
      '--card-border': '#e7e5e4',
      '--card-shadow': '0 1px 3px rgba(161, 98, 7, 0.1)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(87, 83, 78, 0.7)',
      '--modal-bg': '#ffffff',
      '--modal-border': '#e7e5e4',
      
      // Scrollbar
      '--scrollbar-track': '#f5f5f4',
      '--scrollbar-thumb': '#d6d3d1',
      '--scrollbar-thumb-hover': '#a89383',
    }
  },
  
  'vivid-colorful': {
    name: 'Vivid Colorful',
    nameTh: 'สีสันสดใส',
    icon: '🌈',
    vars: {
      // Core colors
      '--accent': '#d946ef',
      '--accent-hover': '#c026d3',
      '--bg': '#faf5ff',
      '--card': '#ffffff',
      '--text': '#4c1d95',
      '--muted': '#a855f7',
      '--border': '#f0abfc',
      '--success': '#22c55e',
      '--danger': '#ef4444',
      '--warning': '#f59e0b',
      '--info': '#06b6d4',
      
      // Sidebar
      '--sidebar-bg': '#7e22ce',
      '--sidebar-border': '#a855f7',
      '--sidebar-text': '#ffffff',
      '--sidebar-muted': '#f0abfc',
      '--sidebar-hover': 'rgba(255, 255, 255, 0.1)',
      '--sidebar-active': 'rgba(255, 255, 255, 0.15)',
      '--sidebar-icon': '#f0abfc',
      '--sidebar-icon-active': '#ffffff',
      '--sidebar-badge-bg': '#ffffff',
      '--sidebar-badge-text': '#7e22ce',
      
      // Brand
      '--brand-text': '#ffffff',
      '--brand-border': 'rgba(255, 255, 255, 0.2)',
      
      // Inputs
      '--input-bg': '#ffffff',
      '--input-border': '#f0abfc',
      '--input-focus-border': '#d946ef',
      '--input-focus-ring': 'rgba(217, 70, 239, 0.15)',
      
      // Buttons
      '--btn-primary-bg': '#d946ef',
      '--btn-primary-text': '#ffffff',
      '--btn-primary-hover': '#c026d3',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#f0abfc',
      '--btn-outline-text': '#d946ef',
      '--btn-outline-hover': '#faf5ff',
      
      // Tables
      '--table-header-bg': '#f5d0fe',
      '--table-header-text': '#a21caf',
      '--table-row-hover': '#faf5ff',
      '--table-border': '#f0abfc',
      
      // Cards
      '--card-border': '#f0abfc',
      '--card-shadow': '0 1px 3px rgba(217, 70, 239, 0.1)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(126, 34, 206, 0.7)',
      '--modal-bg': '#ffffff',
      '--modal-border': '#f0abfc',
      
      // Scrollbar
      '--scrollbar-track': '#f5d0fe',
      '--scrollbar-thumb': '#f0abfc',
      '--scrollbar-thumb-hover': '#e879f9',
    }
  },
  
  'silver-grey': {
    name: 'Silver Grey',
    nameTh: 'เงิน/เทา',
    icon: '⚪',
    vars: {
      // Core colors
      '--accent': '#475569',
      '--accent-hover': '#334155',
      '--bg': '#f8fafc',
      '--card': '#ffffff',
      '--text': '#1e293b',
      '--muted': '#64748b',
      '--border': '#e2e8f0',
      '--success': '#16a34a',
      '--danger': '#dc2626',
      '--warning': '#f59e0b',
      '--info': '#0ea5e9',
      
      // Sidebar
      '--sidebar-bg': '#334155',
      '--sidebar-border': '#475569',
      '--sidebar-text': '#f1f5f9',
      '--sidebar-muted': '#94a3b8',
      '--sidebar-hover': 'rgba(241, 245, 249, 0.1)',
      '--sidebar-active': 'rgba(241, 245, 249, 0.15)',
      '--sidebar-icon': '#94a3b8',
      '--sidebar-icon-active': '#f1f5f9',
      '--sidebar-badge-bg': '#f1f5f9',
      '--sidebar-badge-text': '#334155',
      
      // Brand
      '--brand-text': '#f1f5f9',
      '--brand-border': 'rgba(241, 245, 249, 0.2)',
      
      // Inputs
      '--input-bg': '#ffffff',
      '--input-border': '#e2e8f0',
      '--input-focus-border': '#475569',
      '--input-focus-ring': 'rgba(71, 85, 105, 0.15)',
      
      // Buttons
      '--btn-primary-bg': '#475569',
      '--btn-primary-text': '#ffffff',
      '--btn-primary-hover': '#334155',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#e2e8f0',
      '--btn-outline-text': '#475569',
      '--btn-outline-hover': '#f1f5f9',
      
      // Tables
      '--table-header-bg': '#f1f5f9',
      '--table-header-text': '#64748b',
      '--table-row-hover': '#f8fafc',
      '--table-border': '#e2e8f0',
      
      // Cards
      '--card-border': '#e2e8f0',
      '--card-shadow': '0 1px 3px rgba(71, 85, 105, 0.1)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(51, 65, 85, 0.7)',
      '--modal-bg': '#ffffff',
      '--modal-border': '#e2e8f0',
      
      // Scrollbar
      '--scrollbar-track': '#f1f5f9',
      '--scrollbar-thumb': '#94a3b8',
      '--scrollbar-thumb-hover': '#64748b',
    }
  },
  
  'dark-blue-sea': {
    name: 'Dark Blue Sea',
    nameTh: 'น้ำเงินทะเลเข้ม',
    icon: '🌊',
    vars: {
      // Core colors
      '--accent': '#0ea5e9',
      '--accent-hover': '#0284c7',
      '--bg': '#0c1923',
      '--card': '#112240',
      '--text': '#ccd6f6',
      '--muted': '#8892b0',
      '--border': '#233554',
      '--success': '#4ade80',
      '--danger': '#f87171',
      '--warning': '#fbbf24',
      '--info': '#22d3ee',
      
      // Sidebar
      '--sidebar-bg': '#081420',
      '--sidebar-border': '#112240',
      '--sidebar-text': '#e6f1ff',
      '--sidebar-muted': '#8892b0',
      '--sidebar-hover': 'rgba(14, 165, 233, 0.15)',
      '--sidebar-active': 'rgba(14, 165, 233, 0.25)',
      '--sidebar-icon': '#8892b0',
      '--sidebar-icon-active': '#0ea5e9',
      '--sidebar-badge-bg': '#0ea5e9',
      '--sidebar-badge-text': '#0c1923',
      
      // Brand
      '--brand-text': '#e6f1ff',
      '--brand-border': 'rgba(14, 165, 233, 0.3)',
      
      // Inputs
      '--input-bg': '#112240',
      '--input-border': '#233554',
      '--input-focus-border': '#0ea5e9',
      '--input-focus-ring': 'rgba(14, 165, 233, 0.15)',
      
      // Buttons
      '--btn-primary-bg': '#0ea5e9',
      '--btn-primary-text': '#0c1923',
      '--btn-primary-hover': '#0284c7',
      '--btn-outline-bg': 'transparent',
      '--btn-outline-border': '#233554',
      '--btn-outline-text': '#0ea5e9',
      '--btn-outline-hover': 'rgba(14, 165, 233, 0.1)',
      
      // Tables
      '--table-header-bg': '#112240',
      '--table-header-text': '#8892b0',
      '--table-row-hover': 'rgba(14, 165, 233, 0.05)',
      '--table-border': '#233554',
      
      // Cards
      '--card-border': '#233554',
      '--card-shadow': '0 1px 3px rgba(0, 0, 0, 0.5)',
      
      // Modals/Overlays
      '--modal-overlay': 'rgba(8, 20, 32, 0.9)',
      '--modal-bg': '#112240',
      '--modal-border': '#233554',
      
      // Scrollbar
      '--scrollbar-track': '#081420',
      '--scrollbar-thumb': '#233554',
      '--scrollbar-thumb-hover': '#334155',
    }
  },
};

// Default theme
export const DEFAULT_THEME = 'dark-blue-sea';

// Helper to apply theme to document
export function applyTheme(themeKey) {
  const theme = THEMES[themeKey] || THEMES[DEFAULT_THEME];
  const root = document.documentElement;
  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
  // Store in localStorage
  localStorage.setItem('app-theme', themeKey);
}

// Get current theme from localStorage or default
export function getCurrentTheme() {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('app-theme') || DEFAULT_THEME;
  }
  return DEFAULT_THEME;
}

// Theme list for selector
export const THEME_LIST = Object.entries(THEMES).map(([key, theme]) => ({
  key,
  name: theme.name,
  nameTh: theme.nameTh,
  icon: theme.icon,
}));