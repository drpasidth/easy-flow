import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import TH from './th';

// English text is the key. The Thai dictionary maps English -> Thai.
// Missing keys fall back to the English text, so untranslated strings still show.
// Placeholders like {no} are filled from the vars object.
const STORAGE_KEY = 'easyflow.lang';

const format = (str, vars) =>
  vars ? str.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : str;

const identity = (key, vars) => format(key ?? '', vars);

const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: identity });

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) === 'th' ? 'th' : 'en'; } catch { return 'en'; }
  });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable */ }
    document.documentElement.lang = lang === 'th' ? 'th' : 'en';
  }, [lang]);

  const t = useCallback(
    (key, vars) => format(lang === 'th' ? (TH[key] ?? key ?? '') : (key ?? ''), vars),
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  return useContext(LanguageContext);
}
