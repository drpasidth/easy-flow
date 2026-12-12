import React, { useState, useRef, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/i18n';
import './ThemeSelector.css';

const ThemeSelector = ({ compact = false }) => {
  const { theme, setTheme, themeList, mounted } = useTheme();
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
          buttonRef.current && !buttonRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!mounted) {
    return compact ? null : <div className="theme-selector-loading" />;
  }

  const currentTheme = themeList.find(t => t.key === theme) || themeList[0];

  const handleSelect = (themeKey) => {
    setTheme(themeKey);
    setOpen(false);
  };

  if (compact) {
    // Compact version for sidebar collapsed mode
    return (
      <div className="theme-selector-compact" ref={dropdownRef}>
        <button
          ref={buttonRef}
          className="theme-btn-compact"
          onClick={() => setOpen(!open)}
          title={t('Change theme')}
          aria-label={t('Change theme')}
          aria-expanded={open}
        >
          <span className="theme-icon-compact" role="img" aria-label={currentTheme.icon}>{currentTheme.icon}</span>
          {open && <span className="theme-chevron">▼</span>}
        </button>
        {open && (
          <div className="theme-dropdown theme-dropdown-compact" role="menu">
            {themeList.map((t) => (
              <button
                key={t.key}
                className={`theme-option-compact ${theme === t.key ? 'active' : ''}`}
                onClick={() => handleSelect(t.key)}
                role="menuitem"
                title={lang === 'th' ? t.nameTh : t.name}
              >
                <span className="theme-icon-compact" role="img" aria-label={t.icon}>{t.icon}</span>
                <span className="theme-name-compact">{lang === 'th' ? t.nameTh : t.name}</span>
                {theme === t.key && <span className="theme-check">✓</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Full version for sidebar expanded mode or settings
  return (
    <div className="theme-selector" ref={dropdownRef}>
      <button
        ref={buttonRef}
        className="theme-btn"
        onClick={() => setOpen(!open)}
        title={t('Change theme')}
        aria-label={t('Change theme')}
        aria-expanded={open}
      >
        <span className="theme-icon" role="img" aria-label={currentTheme.icon}>{currentTheme.icon}</span>
        <span className="theme-name">{lang === 'th' ? currentTheme.nameTh : currentTheme.name}</span>
        <span className="theme-chevron">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="theme-dropdown" role="menu">
          {themeList.map((t) => (
            <button
              key={t.key}
              className={`theme-option ${theme === t.key ? 'active' : ''}`}
              onClick={() => handleSelect(t.key)}
              role="menuitem"
            >
              <span className="theme-icon" role="img" aria-label={t.icon}>{t.icon}</span>
              <div className="theme-info">
                <span className="theme-name">{lang === 'th' ? t.nameTh : t.name}</span>
                <span className="theme-name-en">{t.name}</span>
              </div>
              {theme === t.key && <span className="theme-check">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ThemeSelector;