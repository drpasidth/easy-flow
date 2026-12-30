import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { GripVertical, X } from 'lucide-react';
import { contactKey } from '../utils/contactId';

// App fields a contact can be imported into. `aliases` are header names that are auto-mapped.
export const CONTACT_IMPORT_FIELDS = [
  { key: 'name', label: 'Name', required: true, aliases: ['name', 'ชื่อ', 'ชื่อ-นามสกุล', 'ชื่อบริษัท', 'companyname', 'customername', 'vendorname'] },
  { key: 'type', label: 'Type', aliases: ['type', 'ประเภท', 'contacttype'] },
  { key: 'contactPerson', label: 'Contact person', aliases: ['contactperson', 'contact', 'ผู้ติดต่อ'] },
  { key: 'taxId', label: 'Tax ID', aliases: ['taxid', 'taxnumber', 'เลขผู้เสียภาษี', 'เลขประจำตัวผู้เสียภาษี'] },
  { key: 'phone', label: 'Phone', aliases: ['phone', 'tel', 'telephone', 'mobile', 'โทรศัพท์', 'เบอร์โทร', 'เบอร์โทรศัพท์'] },
  { key: 'email', label: 'Email', aliases: ['email', 'e-mail', 'อีเมล', 'อีเมลล์'] },
  { key: 'address', label: 'Address', aliases: ['address', 'ที่อยู่'] },
  { key: 'customerId', label: 'contact_ID', aliases: ['contactid', 'contact_id', 'contact id', 'customerid', 'customer_id', 'customer id', 'customer no', 'vendorid', 'vendor_id', 'vendor id', 'รหัสลูกค้า', 'รหัสผู้ขาย'] },
  { key: 'branch', label: 'Branch', aliases: ['branch', 'branchname', 'branchcode', 'สาขา'] },
  { key: 'code', label: 'Code', aliases: ['code', 'รหัส'] },
  { key: 'remark', label: 'Remark', aliases: ['remark', 'remarks', 'note', 'หมายเหตุ'] },
  { key: 'district', label: 'District', aliases: ['district', 'อำเภอ', 'เขต', 'อำเภอ/เขต'] },
  { key: 'province', label: 'Province', aliases: ['province', 'จังหวัด'] },
  { key: 'zip', label: 'Zip', aliases: ['zip', 'zipcode', 'postcode', 'postalcode', 'รหัสไปรษณีย์'] },
  { key: 'region', label: 'Region', aliases: ['region', 'ภาค'] },
  { key: 'salesPerson', label: 'Sales person', aliases: ['salesperson', 'sales', 'พนักงานขาย'] },
];

const CONTACT_TYPE_LABELS = {
  customer: 'ลูกค้า (Customer)',
  vendor: 'ผู้ขาย (Vendor)',
  both: 'ลูกค้า/ผู้ขาย (Both)',
};

const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s_\-().\/]/g, '');

// Reads the first sheet of an Excel file: first row = headers, the rest = data rows.
export function readContactSheet(arrayBuffer) {
  const wb = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false, blankrows: false });
  if (rows.length === 0) return { headers: [], dataRows: [] };
  const width = Math.max(...rows.map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => String(rows[0][i] ?? '').trim() || `Column ${i + 1}`);
  const dataRows = rows.slice(1).filter((r) => r.some((v) => String(v).trim() !== ''));
  return { headers, dataRows };
}

// Guess the mapping from header names. Returns { fieldKey: columnIndex }.
export function autoMapHeaders(headers) {
  const mapping = {};
  const used = new Set();
  CONTACT_IMPORT_FIELDS.forEach((f) => {
    const wanted = [norm(f.key), norm(f.label), ...f.aliases.map(norm)];
    const idx = headers.findIndex((h, i) => !used.has(i) && wanted.includes(norm(h)));
    if (idx >= 0) { mapping[f.key] = idx; used.add(idx); }
  });
  return mapping;
}

// Maps a Type cell to 'customer' | 'vendor' | 'both'. Empty or unrecognised values use `fallback`.
export const normalizeType = (v, fallback = 'customer') => {
  const s = String(v || '').toLowerCase().trim();
  if (!s) return fallback;
  if (s.includes('both') || s.includes('ทั้งสอง') || s.includes('ลูกค้า/ผู้ขาย') || s.includes('ลูกค้าและผู้ขาย')) return 'both';
  if (s.includes('vendor') || s.includes('supplier') || s.includes('ผู้ขาย') || s.includes('ซัพพลายเออร์') || s.includes('ผู้จำหน่าย')) return 'vendor';
  if (s.includes('customer') || s.includes('ลูกค้า')) return 'customer';
  return fallback;
};

// Converts data rows into contact records using the mapping. Rows without a name are skipped.
// A row's Type column wins; rows without one get `defaultType` (the type chosen for this import).
export function buildContactsFromRows(dataRows, mapping, defaultType = 'customer') {
  const cell = (row, key) => {
    const idx = mapping[key];
    return idx == null ? '' : String(row[idx] ?? '').trim();
  };
  return dataRows
    .map((row) => ({
      type: normalizeType(cell(row, 'type'), defaultType),
      name: cell(row, 'name'),
      contactPerson: cell(row, 'contactPerson'),
      taxId: cell(row, 'taxId').replace(/[\s-]/g, ''),
      phone: cell(row, 'phone'),
      email: cell(row, 'email'),
      address: cell(row, 'address'),
      customerId: cell(row, 'customerId'),
      code: cell(row, 'code'),
      branch: cell(row, 'branch'),
      remark: cell(row, 'remark'),
      district: cell(row, 'district'),
      province: cell(row, 'province'),
      zip: cell(row, 'zip').replace(/\s/g, ''),
      region: cell(row, 'region'),
      salesPerson: cell(row, 'salesPerson'),
    }))
    .filter((c) => c.name);
}

// Put a column on a field. Any other field that used this column is cleared (one column -> one field).
const assign = (prev, key, colIdx) => {
  const next = { ...prev };
  if (colIdx == null) { delete next[key]; return next; }
  Object.keys(next).forEach((k) => { if (next[k] === colIdx) delete next[k]; });
  next[key] = colIdx;
  return next;
};

const chipStyle = {
  display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 6,
  border: '1px solid #c4b5fd', background: '#ede9fe', fontSize: 13, minWidth: 0,
};

export default function ContactImportMapper({ fileName, headers, dataRows, canMap, defaultType = 'customer', existingContacts = [], onConfirm, onCancel }) {
  const [mapping, setMapping] = useState(() => autoMapHeaders(headers));
  const [importType, setImportType] = useState(defaultType); // used for rows without a Type value
  const [dragOver, setDragOver] = useState(null); // field key, 'columns', or null

  // First non-empty sample value per Excel column, to help the admin recognise it.
  const samples = useMemo(() => headers.map((_, i) => {
    const hit = dataRows.slice(0, 20).find((r) => String(r[i] ?? '').trim() !== '');
    return hit ? String(hit[i]).trim() : '';
  }), [headers, dataRows]);

  const contacts = useMemo(() => buildContactsFromRows(dataRows, mapping, importType), [dataRows, mapping, importType]);
  const skipped = dataRows.length - contacts.length;
  // Rows whose contact_ID already exists, or repeats an earlier row in this file. These are skipped on import.
  const duplicateCount = useMemo(() => {
    const used = new Set(existingContacts.map((c) => contactKey(c.customerId)).filter(Boolean));
    let n = 0;
    contacts.forEach((c) => {
      const key = contactKey(c.customerId);
      if (!key) return;
      if (used.has(key)) n++; else used.add(key);
    });
    return n;
  }, [contacts, existingContacts]);
  const badTaxIds = contacts.filter((c) => c.taxId && !/^\d{13}$/.test(c.taxId)).length;
  const hasName = mapping.name != null;
  const usedCols = new Set(Object.values(mapping));

  const dragStart = (e, payload) => {
    if (!canMap) { e.preventDefault(); return; }
    e.dataTransfer.setData('text/plain', payload);
    e.dataTransfer.effectAllowed = 'move';
  };

  const dropOnField = (e, key) => {
    e.preventDefault();
    setDragOver(null);
    if (!canMap) return;
    const payload = e.dataTransfer.getData('text/plain') || '';
    if (payload.startsWith('col:')) {
      const col = Number(payload.slice(4));
      setMapping((p) => assign(p, key, col));
    } else if (payload.startsWith('field:')) {
      const from = payload.slice(6);
      if (from === key) return;
      setMapping((p) => {
        const col = p[from];
        const cleared = { ...p };
        delete cleared[from];
        return assign(cleared, key, col);
      });
    }
  };

  // Dropping a field on the column list removes its mapping.
  const dropOnColumns = (e) => {
    e.preventDefault();
    setDragOver(null);
    if (!canMap) return;
    const payload = e.dataTransfer.getData('text/plain') || '';
    if (payload.startsWith('field:')) {
      const from = payload.slice(6);
      setMapping((p) => { const n = { ...p }; delete n[from]; return n; });
    }
  };

  const allowDrop = (e, target) => {
    if (!canMap) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(target);
  };

  const fieldZoneStyle = (key) => ({
    flex: 1, minWidth: 0, minHeight: 40, display: 'flex', alignItems: 'center', gap: 8,
    padding: 6, borderRadius: 6, border: `2px dashed ${dragOver === key ? '#7c3aed' : '#d1d5db'}`,
    background: dragOver === key ? '#f5f3ff' : 'transparent',
  });

  const confirm = () => onConfirm(contacts);

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span className="card-title">Import mapping: {fileName}</span>
        <span className="text-muted" style={{ fontSize: 13 }}>
          {canMap
            ? 'ลากคอลัมน์จากไฟล์ (ซ้าย) ไปวางที่ฟิลด์ของระบบ (ขวา) · ลากฟิลด์กลับไปที่ช่องซ้ายเพื่อยกเลิก'
            : 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่แก้ไข mapping ได้ — ระบบจับคู่ให้อัตโนมัติ'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) minmax(320px, 1.4fr)', gap: 16, marginTop: 8 }}>
        {/* Left: Excel columns */}
        <div
          onDragOver={(e) => allowDrop(e, 'columns')}
          onDragLeave={() => setDragOver(null)}
          onDrop={dropOnColumns}
          style={{ border: `2px dashed ${dragOver === 'columns' ? '#7c3aed' : 'transparent'}`, borderRadius: 8, padding: 4 }}
        >
          <div style={{ fontWeight: 600, marginBottom: 8 }}>คอลัมน์ในไฟล์ Excel ({headers.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {headers.map((h, i) => {
              const used = usedCols.has(i);
              return (
                <div
                  key={i}
                  draggable={canMap}
                  onDragStart={(e) => dragStart(e, `col:${i}`)}
                  title={used ? 'ใช้แล้ว' : 'ลากไปวางที่ฟิลด์ของระบบ'}
                  style={{
                    ...chipStyle,
                    cursor: canMap ? 'grab' : 'default',
                    opacity: used ? 0.5 : 1,
                    background: used ? '#f3f4f6' : '#fff',
                    borderColor: used ? '#d1d5db' : '#9ca3af',
                  }}
                >
                  {canMap && <GripVertical size={14} />}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {String.fromCharCode(65 + (i % 26))}: {h}
                    </div>
                    <div className="text-muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      ตัวอย่าง: {samples[i] || '—'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: app fields */}
        <div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>ฟิลด์ในระบบ</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {CONTACT_IMPORT_FIELDS.map((f) => {
              const col = mapping[f.key];
              const mapped = col != null;
              return (
                <div key={f.key} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 170px', gap: 8, alignItems: 'center' }}>
                  <div style={{ fontSize: 14 }}>
                    {f.label}{f.required && <span style={{ color: '#dc2626' }}> *</span>}
                  </div>
                  <div
                    onDragOver={(e) => allowDrop(e, f.key)}
                    onDragLeave={() => setDragOver(null)}
                    onDrop={(e) => dropOnField(e, f.key)}
                    style={fieldZoneStyle(f.key)}
                  >
                    {mapped ? (
                      <div
                        draggable={canMap}
                        onDragStart={(e) => dragStart(e, `field:${f.key}`)}
                        style={{ ...chipStyle, flex: 1, cursor: canMap ? 'grab' : 'default' }}
                      >
                        {canMap && <GripVertical size={14} />}
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {String.fromCharCode(65 + (col % 26))}: {headers[col]}
                        </span>
                        {canMap && (
                          <button type="button" className="btn btn-outline btn-sm" title="ยกเลิก" onClick={() => setMapping((p) => assign(p, f.key, null))} style={{ padding: 2 }}>
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted" style={{ fontSize: 13 }}>
                        {canMap ? 'ลากคอลัมน์มาวางที่นี่' : 'ไม่ได้จับคู่'}
                      </span>
                    )}
                  </div>
                  <select
                    disabled={!canMap}
                    value={mapped ? col : ''}
                    onChange={(e) => {
                      const v = e.target.value;
                      setMapping((p) => assign(p, f.key, v === '' ? null : Number(v)));
                    }}
                    style={{ width: '100%' }}
                    aria-label={`เลือกคอลัมน์สำหรับ ${f.label}`}
                  >
                    <option value="">— ไม่นำเข้า —</option>
                    {headers.map((h, i) => <option key={i} value={i}>{String.fromCharCode(65 + (i % 26))}: {h}</option>)}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <label style={{ fontWeight: 600 }} htmlFor="importTypeSelect">ประเภทของรายการที่นำเข้า:</label>
        <select id="importTypeSelect" value={importType} onChange={(e) => setImportType(e.target.value)}>
          {Object.entries(CONTACT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="text-muted" style={{ fontSize: 13 }}>
          ใช้กับแถวที่ไม่มีค่าในคอลัมน์ Type ถ้าไฟล์มีคอลัมน์ Type ระบบจะใช้ค่าจากไฟล์ตามแถว
        </span>
      </div>

      <div style={{ marginTop: 16 }}>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>ตัวอย่างข้อมูล (5 แถวแรก)</div>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th><th>Type</th><th>Contact person</th><th>Tax ID</th><th>Phone</th><th>Email</th><th>Address</th>
              </tr>
            </thead>
            <tbody>
              {contacts.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted">ยังไม่มีแถวที่นำเข้าได้</td></tr>
              ) : contacts.slice(0, 5).map((c, i) => (
                <tr key={i}>
                  <td>{c.name}</td><td>{c.type}</td><td>{c.contactPerson || '—'}</td><td>{c.taxId || '—'}</td>
                  <td>{c.phone || '—'}</td><td>{c.email || '—'}</td><td>{c.address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 10, fontSize: 13 }}>
        <div>พบข้อมูลที่นำเข้าได้ <b>{contacts.length}</b> แถว{skipped > 0 && <>, ข้าม <b>{skipped}</b> แถวที่ไม่มีชื่อ</>}</div>
        {duplicateCount > 0 && <div style={{ color: '#b45309' }}>พบ contact_ID ซ้ำ {duplicateCount} แถว (จะข้ามแถวเหล่านี้ตอนนำเข้า)</div>}
        {badTaxIds > 0 && <div style={{ color: '#b45309' }}>เตือน: {badTaxIds} แถวมีเลขผู้เสียภาษีไม่ครบ 13 หลัก</div>}
        {!hasName && <div style={{ color: '#dc2626' }}>ต้องจับคู่คอลัมน์ให้กับฟิลด์ Name ก่อน</div>}
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
        <button className="btn btn-primary" onClick={confirm} disabled={!hasName || contacts.length === 0}>
          Import {contacts.length} รายการ
        </button>
        <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
