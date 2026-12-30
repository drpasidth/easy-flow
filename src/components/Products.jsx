import React, { useState } from 'react';
import { Plus, Edit, Trash2, Wand2, Eye, Printer, Upload, Download } from 'lucide-react';
import { useAuth } from './AuthGate';
import ProductCategories from './ProductCategories';
import { suggestItemCode, matchesItemCodeFormat } from '../utils/itemCode';
import { printItemLabels, DEFAULT_LABEL_SIZE, LABEL_SIZE_LIMITS, BAR_SCALE_LIMITS } from '../utils/printLabels';
import { findProductByBarcode } from '../utils/barcodeLookup';
import usePersistentState from '../data/usePersistentState';
import Pagination, { usePagination } from './Pagination';
import * as XLSX from 'xlsx';

const EMPTY = { code: '', barcode: '', name: '', unit: '', price: 0, cost: 0, onHand: 0, categoryCode: '', subCode: '' };

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Products({ products, categories, subCategories, onSave, onImport, onDelete, onOpen, onSaveCategories, onSaveSubCategories, showSettingsInitially = false }) {
  const { can } = useAuth();
  const canCreate = can('products', 'create');
  const canEdit = can('products', 'edit');
  const canDelete = can('products', 'delete');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [showCategories, setShowCategories] = useState(showSettingsInitially);
  const [editing, setEditing] = useState(null); // product being edited, or 'new'
  const [form, setForm] = useState(EMPTY);
  const [scanNew, setScanNew] = useState(''); // scanner input on the New product form
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [selectedIds, setSelectedIds] = useState([]); // ids of ticked products
  const [printMsg, setPrintMsg] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [previewRows, setPreviewRows] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  // Print settings are saved (SQLite, collection "printSettings") and restored next time.
  // The API stores collections as arrays, so the settings object is kept as a one-item list.
  const PRINT_DEFAULTS = { printType: 'qr', labelSize: DEFAULT_LABEL_SIZE, barScale: 100 }; // labelSize in mm (height 0 = auto), barScale in percent
  const [printSettingsList, setPrintSettingsList] = usePersistentState('printSettings', [PRINT_DEFAULTS]);
  const printSettings = { ...PRINT_DEFAULTS, ...(printSettingsList[0] || {}) };
  const printType = printSettings.printType;
  const labelSize = printSettings.labelSize;
  const barScale = printSettings.barScale;
  const updatePrintSettings = (patch) => setPrintSettingsList((list) => [{ ...PRINT_DEFAULTS, ...(list[0] || {}), ...patch }]);
  const setPrintType = (v) => updatePrintSettings({ printType: v });
  const setLabelSize = (v) => updatePrintSettings({ labelSize: v });
  const setBarScale = (v) => updatePrintSettings({ barScale: v });

  const catName = (code) => categories.find((c) => c.code === code)?.name || '';
  const subName = (subCode) => subCategories.find((s) => s.code === subCode)?.name || '';

  const q = search.trim().toLowerCase();
  const visible = products.filter((p) =>
    (!filterCat || p.categoryCode === filterCat) &&
    (!q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)));

  const pg = usePagination(visible);
  const selectedSet = new Set(selectedIds.map(String));
  const allVisibleSelected = visible.length > 0 && visible.every((p) => selectedSet.has(String(p.id)));
  const toggleAll = () => {
    const visibleIds = visible.map((p) => String(p.id));
    setSelectedIds(allVisibleSelected
      ? selectedIds.filter((id) => !visibleIds.includes(String(id)))
      : [...selectedIds, ...visibleIds.filter((id) => !selectedSet.has(id))]);
  };
  const toggleOne = (id) => {
    const key = String(id);
    setSelectedIds(selectedSet.has(key)
      ? selectedIds.filter((x) => String(x) !== key)
      : [...selectedIds, id]);
  };

  const handlePrint = async () => {
    const items = products
      .filter((p) => selectedSet.has(String(p.id)))
      .map((p) => ({ ...p, categoryName: catName(p.categoryCode), subName: subName(p.subCode) }));
    if (items.length === 0) return setPrintMsg('เลือกสินค้าที่ต้องการพิมพ์ก่อน');
    setPrintMsg('กำลังสร้างป้าย...');
    const res = await printItemLabels(items, printType, labelSize, { barScale });
    if (res.error) return setPrintMsg(res.error);
    setPrintMsg(res.skipped.length
      ? `พิมพ์ ${res.printed} รายการ ข้าม ${res.skipped.length} รายการที่สร้างบาร์โค้ดไม่ได้: ${res.skipped.join(', ')}`
      : `พิมพ์ ${res.printed} รายการ`);
  };

  // Quick add of a category / sub-category from the product form. Saved immediately and selected.
  const [quickAdd, setQuickAdd] = useState(null); // { kind: 'cat' | 'sub', code, name, error }
  const openQuickAdd = (kind) => setQuickAdd({ kind, code: '', name: '', error: '' });
  const saveQuickAdd = () => {
    const code = quickAdd.code.trim().toUpperCase();
    const name = quickAdd.name.trim();
    const isCat = quickAdd.kind === 'cat';
    const list = isCat ? categories : subCategories;
    if (!/^[A-Z0-9]{2}$/.test(code)) return setQuickAdd({ ...quickAdd, error: 'รหัสต้องเป็นตัวอักษรหรือตัวเลข 2 ตัว' });
    if (!name) return setQuickAdd({ ...quickAdd, error: 'กรุณาระบุชื่อ' });
    if (list.some((x) => x.code === code)) return setQuickAdd({ ...quickAdd, error: 'รหัสนี้มีอยู่แล้ว' });
    if (isCat) {
      onSaveCategories([...categories, { code, name }]);
      setForm({ ...form, categoryCode: code });
    } else {
      onSaveSubCategories([...subCategories, { code, name }]);
      setForm({ ...form, subCode: code });
    }
    setQuickAdd(null);
    setError('');
    setInfo(`เพิ่ม${isCat ? 'หมวดหมู่' : 'หมวดย่อย'} ${code} - ${name} แล้ว`);
  };

  const openNew = () => { setEditing('new'); setForm(EMPTY); setError(''); setInfo(''); };
  const openEdit = (p) => { setEditing(p); setForm({ ...EMPTY, ...p }); setError(''); setInfo(''); };
  const close = () => { setEditing(null); setForm(EMPTY); setError(''); setInfo(''); setQuickAdd(null); };

  // Fills the code field with the next free number. The field stays editable.
  const handleSuggest = () => {
    if (!form.categoryCode || !form.subCode) {
      setError('เลือกหมวดหมู่และหมวดย่อยก่อน จึงจะแนะนำรหัสได้');
      return;
    }
    const code = suggestItemCode({ categoryCode: form.categoryCode, subCode: form.subCode, products });
    if (!code) return setError('รหัสในหมวดนี้ครบ 999 แล้ว');
    setForm({ ...form, code });
    setError('');
    setInfo(`แนะนำรหัส ${code} (แก้ไขได้)`);
  };

  // Scanner on the New product form: the barcode is saved with the product (item code is still set separately).
  const handleNewScan = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const v = scanNew.trim();
    setScanNew('');
    if (!v) return;
    const dup = products.find((p) => p.barcode && String(p.barcode) === v);
    if (dup) return setError(`บาร์โค้ด ${v} มีอยู่แล้วในสินค้า: ${dup.code} - ${dup.name}`);
    setForm({ ...form, barcode: v });
    setError('');
    setInfo(`บันทึกบาร์โค้ด ${v} กับสินค้านี้แล้ว`);
  };

  const handleSave = () => {
    const code = form.code.trim().toUpperCase();
    if (!code) return setError('กรุณาระบุรหัสสินค้า');
    if (!form.name.trim()) return setError('กรุณาระบุชื่อสินค้า');
    if (!form.categoryCode || !form.subCode) return setError('กรุณาเลือกหมวดหมู่และหมวดย่อย');

    const original = editing && editing !== 'new' ? editing.code : null;
    if (code !== original && !matchesItemCodeFormat(code, { categoryCode: form.categoryCode, subCode: form.subCode })) {
      return setError(`รหัสต้องเป็นรูปแบบ ${form.categoryCode}${form.subCode} + เลขท้าย 2 หลัก (ตัวเลข) เช่น ${form.categoryCode}${form.subCode}01`);
    }
    if (products.some((p) => p.code.toUpperCase() === code && (editing === 'new' || p.id !== editing.id))) {
      return setError('รหัสสินค้านี้มีอยู่แล้ว');
    }
    if (form.barcode && products.some((p) => p.barcode && String(p.barcode) === form.barcode && (editing === 'new' || p.id !== editing.id))) {
      return setError(`บาร์โค้ด ${form.barcode} มีอยู่แล้วในสินค้าอื่น`);
    }
    if (Number(form.price) < 0 || Number(form.cost) < 0) return setError('ราคาต้องไม่ติดลบ');

    const record = {
      ...form,
      code,
      name: form.name.trim(),
      unit: form.unit.trim(),
      price: Number(form.price) || 0,
      cost: Number(form.cost) || 0,
      onHand: Number(form.onHand) || 0,
    };
    if (editing !== 'new') record.id = editing.id;
    onSave(record);
    close();
  };

  // ---- Excel export ----
  const handleExportExcel = () => {
    const rows = products.map((p) => ({
      Code: p.code,
      Barcode: p.barcode || '',
      Name: p.name,
      Unit: p.unit || '',
      'Sales price': Number(p.price || 0),
      Cost: Number(p.cost || 0),
      'On hand': Number(p.onHand || 0),
      Category: p.categoryCode || '',
      'Sub-category': p.subCode || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Products');
    XLSX.writeFile(wb, 'products-export.xlsx');
    setInfo('ส่งออกรายการสินค้าเป็น Excel แล้ว');
    setError('');
  };

  // ---- Excel import ----
  const handleImportFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
        if (rows.length < 2) {
          setImportMsg('ไฟล์ว่างหรือไม่มีข้อมูล');
          return;
        }
        const header = rows[0].map((h) => String(h).toLowerCase().trim());
        // Expected headers (Thai/English variations) – we map by index
        const idx = {
          code: header.indexOf('code'),
          barcode: header.indexOf('barcode'),
          name: header.indexOf('name'),
          unit: header.indexOf('unit'),
          price: header.indexOf('sales price'),
          cost: header.indexOf('cost'),
          onHand: header.indexOf('on hand'),
          category: header.indexOf('category'),
          sub: header.indexOf('sub-category'),
        };
        const parsed = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i];
          if (!r || r.length === 0) continue;
          const prod = {
            code: r[idx.code] ? String(r[idx.code]).trim() : '',
            barcode: r[idx.barcode] ? String(r[idx.barcode]).trim() : '',
            name: r[idx.name] ? String(r[idx.name]).trim() : '',
            unit: r[idx.unit] ? String(r[idx.unit]).trim() : '',
            price: r[idx.price] ? Number(r[idx.price]) : 0,
            cost: r[idx.cost] ? Number(r[idx.cost]) : 0,
            onHand: r[idx.onHand] ? Number(r[idx.onHand]) : 0,
            categoryCode: r[idx.category] ? String(r[idx.category]).trim() : '',
            subCode: r[idx.sub] ? String(r[idx.sub]).trim() : '',
          };
          // Basic validation (same rules as handleSave without editing)
          if (!prod.code || !prod.name) continue; // skip incomplete rows
          parsed.push(prod);
        }
        setPreviewRows(parsed);
        setShowPreview(true);
        setImportMsg('');
      } catch (err) {
        console.error(err);
        setImportMsg('อ่านไฟล์ล้มเหลว');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Confirm and save previewed rows
  const handleConfirmImport = () => {
    if (!previewRows.length) {
      setImportMsg('\u0e44\u0e21\u0e48\u0e21\u0e35\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e19\u0e33\u0e40\u0e02\u0e49\u0e32');
      setShowPreview(false);
      return;
    }
    if (onImport) {
      onImport(previewRows);
    } else {
      previewRows.forEach((prod) => onSave({ ...prod, id: undefined }));
    }
    setImportMsg(`\u0e19\u0e33\u0e40\u0e02\u0e49\u0e32 ${previewRows.length} \u0e23\u0e32\u0e22\u0e01\u0e32\u0e23`);
    setShowPreview(false);
    setPreviewRows([]);
  };


  const handleAI = () => {
    console.log('AI button clicked');
  };

  return (
    <>
    <div className="page">
      <div className="page-header">
        <div className="page-title">Inventory / Products (สินค้า)</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => setShowCategories((v) => !v)}>
            {showCategories ? 'Hide' : 'Manage'} categories & item code
          </button>
          <button className="btn btn-outline" onClick={handleExportExcel}><Download size={16} /> Export Excel</button>
          <label htmlFor="importFileInput" className="btn btn-outline" style={{ margin: 0 }}>
            <Upload size={16} /> Import Excel
          </label>
          <input id="importFileInput" type="file" accept=".xlsx,.xls" onChange={handleImportFile} style={{ display: 'none' }} />
          {canCreate && <button className="btn btn-primary" onClick={openNew}><Plus size={18} /> Add Product</button>}
        </div>
      </div>

      {showCategories && (
        <ProductCategories
          categories={categories}
          subCategories={subCategories}
          products={products}
          onSaveCategories={onSaveCategories}
          onSaveSubCategories={onSaveSubCategories}
        />
      )}

      {editing && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <span className="card-title">{editing === 'new' ? 'New product' : `Edit ${editing.code}`}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {editing === 'new' && (
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <label style={{ margin: 0 }}>Scan barcode (ถ้าสินค้ามีบาร์โค้ดมาแล้ว)</label>
                <input
                  autoFocus
                  placeholder="สแกนบาร์โค้ดของสินค้าใหม่ แล้วกด Enter — บาร์โค้ดจะถูกใช้เป็นรหัสสินค้า"
                  value={scanNew}
                  onChange={(e) => setScanNew(e.target.value)}
                  onKeyDown={handleNewScan}
                  style={{ flex: 1, minWidth: 260 }}
                />
                {form.barcode && (
                  <span>
                    Barcode: <b>{form.barcode}</b>{' '}
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => setForm({ ...form, barcode: '' })}>Clear</button>
                  </span>
                )}
              </div>
            )}
            {/* Category and Sub-category share one row; Sub-category is 25% wider (1.25 : 1). */}
            <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) minmax(225px, 1.25fr)', gap: 12 }}>
              <div>
                <label>Category *</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select style={{ flex: 1, minWidth: 0 }} value={form.categoryCode} onChange={(e) => setForm({ ...form, categoryCode: e.target.value })}>
                    <option value="">-- เลือกหมวดหมู่ --</option>
                    {categories.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
                  </select>
                  <button className="btn btn-outline btn-sm" type="button" onClick={() => openQuickAdd('cat')} title="เพิ่มหมวดหมู่ใหม่">
                    <Plus size={14} /> New category
                  </button>
                </div>
              </div>
              <div>
                <label>Sub-category *</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select style={{ flex: 1, minWidth: 0 }} value={form.subCode} onChange={(e) => setForm({ ...form, subCode: e.target.value })}>
                    <option value="">-- เลือกหมวดย่อย --</option>
                    {subCategories.map((s) => <option key={s.code} value={s.code}>{s.code} - {s.name}</option>)}
                  </select>
                  <button className="btn btn-outline btn-sm" type="button" onClick={() => openQuickAdd('sub')} title="เพิ่มหมวดย่อยใหม่">
                    <Plus size={14} /> New sub-category
                  </button>
                </div>
              </div>
            </div>
            {quickAdd && (
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', padding: 10, border: '1px dashed #cbd5e1', borderRadius: 6 }}>
                <div>
                  <label>{quickAdd.kind === 'cat' ? 'New category code (2)' : 'New sub-category code (2)'}</label>
                  <input
                    autoFocus
                    maxLength={2}
                    value={quickAdd.code}
                    onChange={(e) => setQuickAdd({ ...quickAdd, code: e.target.value, error: '' })}
                    style={{ width: 90, textTransform: 'uppercase' }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <label>Name</label>
                  <input
                    value={quickAdd.name}
                    onChange={(e) => setQuickAdd({ ...quickAdd, name: e.target.value, error: '' })}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveQuickAdd(); } }}
                  />
                </div>
                <button className="btn btn-primary btn-sm" type="button" onClick={saveQuickAdd}><Plus size={14} /> Add now</button>
                <button className="btn btn-outline btn-sm" type="button" onClick={() => setQuickAdd(null)}>Cancel</button>
                {quickAdd.error && <div style={{ color: '#dc2626', width: '100%' }}>{quickAdd.error}</div>}
              </div>
            )}
            <div style={{ gridColumn: 'span 2' }}>
              <label>Item code *</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  style={{ flex: 1, textTransform: 'uppercase' }}
                />
                <button className="btn btn-outline" type="button" onClick={handleSuggest} title="ใช้รูปแบบรหัสแนะนำ">
                  <Wand2 size={16} /> Suggested Item Number
                </button>
              </div>
              <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>
                รูปแบบ: หมวด (2) + หมวดย่อย (2) + เลขท้าย 2 หลัก เช่น ELCP01 (แก้ไขได้)
              </div>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <label>Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>Unit</label>
              <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </div>
            <div>
              <label>Sales price (บาท)</label>
              <input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div>
              <label>Cost (บาท)</label>
              <input type="number" step="0.01" min="0" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
            </div>
            <div>
              <label>On hand (qty)</label>
              <input type="number" min="0" value={form.onHand} onChange={(e) => setForm({ ...form, onHand: e.target.value })} />
            </div>
          </div>
          {info && !error && <div className="text-muted" style={{ marginTop: 8 }}>{info}</div>}
          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={handleSave}>Save</button>
            <button className="btn btn-outline" onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <input
            placeholder="ค้นหารหัสหรือชื่อสินค้า (หรือสแกนบาร์โค้ด)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              // A barcode scanner types the digits and then presses Enter.
              if (e.key !== 'Enter') return;
              const hit = findProductByBarcode(products, search);
              if (!hit) return;
              e.preventDefault();
              setSearch(hit.code); // show only the item number
              setPrintMsg(`สแกนพบสินค้า: ${hit.code}`);
            }}
            style={{ flex: 1 }}
          />
          <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option value="">ทุกหมวดหมู่</option>
            {categories.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <span className="text-muted">เลือกแล้ว {selectedIds.length} รายการ</span>
          <select value={printType} onChange={(e) => setPrintType(e.target.value)}>
            <option value="qr">QR Code</option>
            <option value="ean13">Barcode (EAN-13)</option>
            <option value="factory">Factory Barcode</option>
            <option value="code128">Code 128</option>
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, margin: 0 }}>
            Size (mm)
            <input
              type="number"
              min={LABEL_SIZE_LIMITS.widthMin}
              max={LABEL_SIZE_LIMITS.widthMax}
              value={labelSize.width}
              onChange={(e) => setLabelSize({ ...labelSize, width: e.target.value })}
              style={{ width: 70 }}
              title="ความกว้างป้าย (mm)"
            />
            ×
            <input
              type="number"
              min={0}
              max={LABEL_SIZE_LIMITS.heightMax}
              value={labelSize.height}
              onChange={(e) => setLabelSize({ ...labelSize, height: e.target.value })}
              style={{ width: 70 }}
              title="ความสูงป้าย (mm) — 0 = อัตโนมัติ"
            />
            <span className="text-muted" style={{ fontSize: '0.85em' }}>(สูง 0 = อัตโนมัติ)</span>
          </label>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="ขนาดบาร์โค้ด / QR">
            Barcode size
            <button className="btn btn-outline btn-sm" type="button" disabled={barScale <= BAR_SCALE_LIMITS.min}
              onClick={() => setBarScale((s) => Math.max(BAR_SCALE_LIMITS.min, s - BAR_SCALE_LIMITS.step))}>−</button>
            <input
              type="number"
              min={BAR_SCALE_LIMITS.min}
              max={BAR_SCALE_LIMITS.max}
              step={BAR_SCALE_LIMITS.step}
              value={barScale}
              onChange={(e) => setBarScale(Number(e.target.value) || BAR_SCALE_LIMITS.min)}
              style={{ width: 70 }}
            />%
            <button className="btn btn-outline btn-sm" type="button" disabled={barScale >= BAR_SCALE_LIMITS.max}
              onClick={() => setBarScale((s) => Math.min(BAR_SCALE_LIMITS.max, s + BAR_SCALE_LIMITS.step))}>+</button>
          </span>
          <button className="btn btn-primary" onClick={handlePrint} disabled={selectedIds.length === 0}>
            <Printer size={16} /> Print selected
          </button>
          {printMsg && <span className="text-muted">{printMsg}</span>}{importMsg && <span className="text-muted" style={{ marginLeft: 8 }}>{importMsg}</span> }
        </div>
        <table className="table">
          <thead>
            <tr>
              <th className="text-center" style={{ width: 40 }}>
                <input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} title="เลือกทั้งหมด / ยกเลิกทั้งหมด" />
              </th>
              <th>Code</th>
              <th>Name</th>
              <th>Category</th>
              <th>Unit</th>
              <th className="text-end">Price</th>
              <th className="text-end">Cost</th>
              <th className="text-end">On hand</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td colSpan={9} className="text-center text-muted">ไม่พบสินค้า</td></tr>
            ) : pg.pageItems.map((p) => (
              <tr key={p.id}>
                <td className="text-center">
                  <input type="checkbox" checked={selectedSet.has(String(p.id))} onChange={() => toggleOne(p.id)} />
                </td>
                <td>{p.code}</td>
                <td>{p.name}</td>
                <td>
                  {p.categoryCode
                    ? <>{catName(p.categoryCode)} / {subName(p.subCode)}</>
                    : <span className="text-muted">ยังไม่กำหนด</span>}
                </td>
                <td>{p.unit || '—'}</td>
                <td className="text-end">{money(p.price)}</td>
                <td className="text-end">{money(p.cost)}</td>
                <td className="text-end">
                  {p.onHand}{' '}
                  {p.onHand <= 0 && <span className="badge badge-cancelled">หมด</span>}
                </td>
                <td className="text-center">
                  {onOpen && <button className="btn btn-outline btn-sm" onClick={() => onOpen(p)} title="View details"><Eye size={16} /></button>}
                  {canEdit && <button className="btn btn-outline btn-sm" onClick={() => openEdit(p)} title="Edit"><Edit size={16} /></button>}
                  {canDelete && <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => onDelete(p.id)} title="Delete"><Trash2 size={16} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pg} />
      </div>
    </div>
    {showPreview && (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-4 rounded shadow-lg max-w-4xl w-full max-h-[80vh] overflow-auto">
          <h3 className="text-lg font-bold mb-2">Preview Imported Products</h3>
          <table className="table-auto w-full text-sm">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Category</th>
                <th>Unit</th>
                <th>Price</th>
                <th>Cost</th>
                <th>On Hand</th>
              </tr>
            </thead>
            <tbody>
              {previewRows.map((r, i) => (
                <tr key={i}>
                  <td>{r.code}</td>
                  <td>{r.name}</td>
                  <td>{r.categoryCode}</td>
                  <td>{r.unit}</td>
                  <td>{r.price}</td>
                  <td>{r.cost}</td>
                  <td>{r.onHand}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end mt-4 gap-2">
            <button className="btn btn-sm btn-outline" onClick={() => { setShowPreview(false); setPreviewRows([]); setImportMsg('การนำเข้าสิเรกยกเลิก'); }}>Cancel</button>
            <button className="btn btn-sm btn-primary" onClick={handleConfirmImport}>Submit</button>
                <button className="btn btn-sm btn-outline" onClick={handleAI}>AI</button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
