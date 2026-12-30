import React, { useMemo, useState } from 'react';

const MAX_RESULTS = 50;

// Searchable account picker: type part of the code, Thai name or English name.
// Every whitespace-separated word in the query must match somewhere in the account.
export default function AccountPicker({ accounts, value, onChange, placeholder = '— ค้นหาบัญชี —' }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const selected = useMemo(
    () => accounts.find((a) => String(a.code) === String(value)),
    [accounts, value],
  );

  const results = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = terms.length === 0
      ? accounts
      : accounts.filter((a) => {
          const hay = `${a.code} ${a.nameTh || ''} ${a.nameEn || ''}`.toLowerCase();
          return terms.every((t) => hay.includes(t));
        });
    return list.slice(0, MAX_RESULTS);
  }, [accounts, query]);

  const choose = (acc) => {
    onChange(String(acc.code));
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && results[active]) {
        e.preventDefault();
        choose(results[active]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input
        type="text"
        style={{ width: '100%' }}
        placeholder={placeholder}
        value={open ? query : (selected ? `${selected.code} · ${selected.nameTh}` : '')}
        onFocus={() => { setOpen(true); setQuery(''); setActive(0); }}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
        onBlur={() => { setOpen(false); setQuery(''); }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <div
          style={{
            position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
            maxHeight: 260, overflowY: 'auto', background: 'var(--card-bg, #fff)',
            border: '1px solid #cbd5e1', borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
          }}
        >
          {results.length === 0 && (
            <div className="text-muted" style={{ padding: '6px 10px', fontSize: 13 }}>ไม่พบบัญชีที่ค้นหา</div>
          )}
          {results.map((a, i) => (
            <div
              key={a.code}
              // onMouseDown keeps focus on the input so the blur handler does not close the list first
              onMouseDown={(e) => { e.preventDefault(); choose(a); }}
              onMouseEnter={() => setActive(i)}
              style={{
                padding: '6px 10px', cursor: 'pointer', fontSize: 13,
                background: i === active ? 'rgba(59,130,246,0.15)' : 'transparent',
              }}
            >
              <b>{a.code}</b> · {a.nameTh}
              {a.nameEn && <span className="text-muted"> ({a.nameEn})</span>}
            </div>
          ))}
          {accounts.length > MAX_RESULTS && results.length === MAX_RESULTS && (
            <div className="text-muted" style={{ padding: '4px 10px', fontSize: 12 }}>
              แสดง {MAX_RESULTS} รายการแรก — พิมพ์เพิ่มเพื่อกรอง
            </div>
          )}
        </div>
      )}
    </div>
  );
}
