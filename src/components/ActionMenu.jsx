import React, { useEffect, useRef, useState } from 'react';

// Dropdown list of row actions. Closes on outside click.
// items: array of { label, icon, onClick, disabled, title, danger }. Falsy entries are skipped.
export default function ActionMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const visible = items.filter(Boolean);
  if (visible.length === 0) return null;
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button className="btn btn-outline btn-sm" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        Actions ▾
      </button>
      {open && (
        <div role="menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, minWidth: 190, padding: 4, zIndex: 20, background: '#fff', color: '#111', border: '1px solid #d1d5db', borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', textAlign: 'left' }}>
          {visible.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              disabled={it.disabled}
              title={it.title || it.label}
              onClick={() => { setOpen(false); it.onClick(); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '6px 10px',
                background: 'none', border: 'none', textAlign: 'left', whiteSpace: 'nowrap',
                cursor: it.disabled ? 'not-allowed' : 'pointer',
                color: it.disabled ? '#9ca3af' : it.danger ? '#dc2626' : 'inherit',
              }}
            >
              {it.icon}{it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
