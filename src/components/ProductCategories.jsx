import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { isValidCategoryCode, isValidSubCode } from '../utils/itemCode';
import Pagination, { usePagination } from './Pagination';
import { useAuth } from './AuthGate';

// Two independent master lists used to build item codes (CATEGORY + SUB-CATEGORY + RUNNING):
//   categories:    [{ code: 'EL', name: 'Electronics' }]
//   subCategories: [{ code: 'CP', name: 'Computers' }]
export default function ProductCategories({ categories, subCategories, products, onSaveCategories, onSaveSubCategories }) {
  const { can } = useAuth();
  const canCreate = can('products', 'create');
  const canEdit = can('products', 'edit');
  const canDelete = can('products', 'delete');
  const [catForm, setCatForm] = useState({ code: '', name: '' });
  const [subForm, setSubForm] = useState({ code: '', name: '' });
  const [catError, setCatError] = useState('');
  const [subError, setSubError] = useState('');

  const addCategory = () => {
    const code = catForm.code.trim().toUpperCase();
    const name = catForm.name.trim();
    if (!isValidCategoryCode(code)) return setCatError('รหัสหมวดหมู่ต้องเป็นตัวอักษรหรือตัวเลข 2 ตัว');
    if (!name) return setCatError('กรุณาระบุชื่อหมวดหมู่');
    if (categories.some((c) => c.code === code)) return setCatError('รหัสหมวดหมู่นี้มีอยู่แล้ว');
    onSaveCategories([...categories, { code, name }]);
    setCatForm({ code: '', name: '' });
    setCatError('');
  };

  const renameCategory = (code, name) => {
    const newName = window.prompt('ชื่อหมวดหมู่ใหม่', name);
    if (!newName || !newName.trim()) return;
    onSaveCategories(categories.map((c) => (c.code === code ? { ...c, name: newName.trim() } : c)));
  };

  const deleteCategory = (code) => {
    const used = products.filter((p) => p.categoryCode === code).length;
    if (used > 0) return setCatError(`ลบไม่ได้: หมวดหมู่ ${code} ถูกใช้กับสินค้า ${used} รายการ`);
    if (!window.confirm(`ลบหมวดหมู่ ${code} ใช่หรือไม่?`)) return;
    onSaveCategories(categories.filter((c) => c.code !== code));
    setCatError('');
  };

  const addSub = () => {
    const code = subForm.code.trim().toUpperCase();
    const name = subForm.name.trim();
    if (!isValidSubCode(code)) return setSubError('รหัสหมวดย่อยต้องเป็นตัวอักษรหรือตัวเลข 2 ตัว');
    if (!name) return setSubError('กรุณาระบุชื่อหมวดย่อย');
    if (subCategories.some((s) => s.code === code)) return setSubError('รหัสหมวดย่อยนี้มีอยู่แล้ว');
    onSaveSubCategories([...subCategories, { code, name }]);
    setSubForm({ code: '', name: '' });
    setSubError('');
  };

  const renameSub = (code, name) => {
    const newName = window.prompt('ชื่อหมวดย่อยใหม่', name);
    if (!newName || !newName.trim()) return;
    onSaveSubCategories(subCategories.map((s) => (s.code === code ? { ...s, name: newName.trim() } : s)));
  };

  const deleteSub = (code) => {
    const used = products.filter((p) => p.subCode === code).length;
    if (used > 0) return setSubError(`ลบไม่ได้: หมวดย่อย ${code} ถูกใช้กับสินค้า ${used} รายการ`);
    if (!window.confirm(`ลบหมวดย่อย ${code} ใช่หรือไม่?`)) return;
    onSaveSubCategories(subCategories.filter((s) => s.code !== code));
    setSubError('');
  };

  const example = categories[0] && subCategories[0]
    ? `${categories[0].code}${subCategories[0].code}001`
    : 'ELCP001';

  const pgCat = usePagination(categories);
  const pgSub = usePagination(subCategories);

  const tableStyle = { marginTop: 12 };
  const formStyle = { display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 16 };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-header"><span className="card-title">Item code: categories & sub-categories</span></div>
      <div className="text-muted" style={{ marginBottom: 8 }}>
        ตัวอย่างรหัสสินค้า: <b>{example}</b> (หมวดหมู่ + หมวดย่อย + เลข 3 หลัก)
      </div>

      {/* ---------- Categories ---------- */}
      <div style={{ fontWeight: 600, marginTop: 8 }}>หมวดหมู่ (Category)</div>
      {catError && <div style={{ color: '#dc2626', marginTop: 8 }}>{catError}</div>}
      <table className="table" style={tableStyle}>
        <thead>
          <tr>
            <th style={{ width: '15%' }}>Code</th>
            <th>Name</th>
            <th className="text-center" style={{ width: '18%' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {categories.length === 0 ? (
            <tr><td colSpan={3} className="text-center text-muted">ยังไม่มีหมวดหมู่</td></tr>
          ) : pgCat.pageItems.map((c) => (
            <tr key={c.code}>
              <td><b>{c.code}</b></td>
              <td>{c.name}</td>
              <td className="text-center">
                <button className="btn btn-outline btn-sm" onClick={() => renameCategory(c.code, c.name)}>Rename</button>{' '}
                <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => deleteCategory(c.code)} title="Delete"><Trash2 size={14} /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination pg={pgCat} />
      <div style={formStyle}>
        <div>
          <label>Code (2 ตัว)</label>
          <input value={catForm.code} maxLength={2} style={{ width: 90 }} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} />
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <label>Name</label>
          <input value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
        </div>
        {canCreate && <button className="btn btn-primary btn-sm" onClick={addCategory}><Plus size={14} /> Add category</button>}
      </div>

      {/* ---------- Sub-categories ---------- */}
      <div style={{ fontWeight: 600, marginTop: 24 }}>หมวดย่อย (Sub-category)</div>
      {subError && <div style={{ color: '#dc2626', marginTop: 8 }}>{subError}</div>}
      <table className="table" style={tableStyle}>
        <thead>
          <tr>
            <th style={{ width: '15%' }}>Code</th>
            <th>Name</th>
            <th className="text-center" style={{ width: '18%' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {subCategories.length === 0 ? (
            <tr><td colSpan={3} className="text-center text-muted">ยังไม่มีหมวดย่อย</td></tr>
          ) : pgSub.pageItems.map((s) => (
            <tr key={s.code}>
              <td><b>{s.code}</b></td>
              <td>{s.name}</td>
              <td className="text-center">
                <button className="btn btn-outline btn-sm" onClick={() => renameSub(s.code, s.name)}>Rename</button>{' '}
                <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => deleteSub(s.code)} title="Delete"><Trash2 size={14} /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination pg={pgSub} />
      <div style={formStyle}>
        <div>
          <label>Code (2 ตัว)</label>
          <input value={subForm.code} maxLength={2} style={{ width: 90 }} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} />
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <label>Name</label>
          <input value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} />
        </div>
        {canCreate && <button className="btn btn-primary btn-sm" onClick={addSub}><Plus size={14} /> Add sub-category</button>}
      </div>
    </div>
  );
}
