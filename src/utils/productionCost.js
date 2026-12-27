// Production costing (ต้นทุนการผลิตตามล็อต/ชุดการผลิต).
//
// A production lot record: { id, no, productId, productName, unit, startDate, endDate, status,
//                            outputQty, note, labour: [{ id, employeeId, name, hours }],
//                            manualMaterials: [{ id, productId, qty, unitCost }],
//                            overheadExtra: [{ id, name, amount }] }
//
// Cost elements of a lot:
//   materials - stock issued with this lot (Stock Issue / Receive > Issue > Production Lot).
//               Unit cost = product cost at the time of issue. Read from stock movements, not stored on the lot.
//   labour    - hours x hourly rate. Hourly rate is computed from the employee's pay in Payroll:
//               daily pay / hoursPerDay, or monthly pay / (daysPerMonth x hoursPerDay).
//   overhead  - automatic formula from Overhead Settings:
//               method 'hours': total labour hours x rate (บาท/ชม.)
//               method 'value': product value x rate (%), where product value = quantity produced x product price
//               plus optional extra overhead lines typed on the lot.

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const LOT_STATUS = {
  open: 'กำลังผลิต (Open)',
  closed: 'ปิดล็อตแล้ว (Closed)',
};

export const OVERHEAD_METHODS = {
  hours: 'ตามชั่วโมงการผลิต (บาท / ชม.)',
  value: 'ตามมูลค่าสินค้า (% ของมูลค่าสินค้าที่ผลิต)',
};

export const DEFAULT_PRODUCTION_SETTINGS = {
  hoursPerDay: 8,
  daysPerMonth: 30,
  overheadMethod: 'hours',
  overheadRate: 0,
};

export function normalizeProductionSettings(s) {
  const src = s && typeof s === 'object' ? s : {};
  return {
    hoursPerDay: num(src.hoursPerDay) > 0 ? num(src.hoursPerDay) : DEFAULT_PRODUCTION_SETTINGS.hoursPerDay,
    daysPerMonth: num(src.daysPerMonth) > 0 ? num(src.daysPerMonth) : DEFAULT_PRODUCTION_SETTINGS.daysPerMonth,
    overheadMethod: src.overheadMethod === 'value' ? 'value' : 'hours',
    overheadRate: Math.max(0, num(src.overheadRate)),
  };
}

// Hourly rate of an employee, from the pay set in Payroll.
export function employeeHourlyRate(emp, settings) {
  if (!emp) return 0;
  const s = normalizeProductionSettings(settings);
  const rate = num(emp.rate);
  if (emp.payType === 'daily') return round2(rate / s.hoursPerDay);
  return round2(rate / (s.daysPerMonth * s.hoursPerDay));
}

// Stock issued into this lot (one row per stock movement). Empty when lotNo is blank.
export function materialsForLot(lotNo, movements) {
  if (!lotNo) return [];
  return (movements || [])
    .filter((m) => m && m.type === 'issue' && m.productionLot === lotNo)
    .map((m) => {
      const qty = num(m.qty);
      const unitCost = num(m.unitCost);
      return {
        id: m.id, date: m.date, productCode: m.productCode, productName: m.productName,
        unit: m.unit || '', qty, unitCost, amount: round2(qty * unitCost), ref: m.ref || '',
      };
    });
}

// Materials entered manually on the lot: [{ id, productId, qty, unitCost }].
export function manualMaterialRows(lot, products = []) {
  return (lot.manualMaterials || []).map((m) => {
    const p = products.find((x) => String(x.id) === String(m.productId));
    const qty = num(m.qty);
    const unitCost = num(m.unitCost);
    return {
      id: m.id, productId: m.productId, productCode: p?.code || '', productName: p?.name || m.productName || '',
      unit: p?.unit || m.unit || '', qty, unitCost, amount: round2(qty * unitCost),
    };
  });
}

// Full cost breakdown of one lot. ctx = { movements, employees, settings }.
export function lotTotals(lot, { movements = [], employees = [], products = [], settings = DEFAULT_PRODUCTION_SETTINGS } = {}) {
  const s = normalizeProductionSettings(settings);
  const mats = materialsForLot(lot.no, movements);
  const manualMats = manualMaterialRows(lot, products);
  const materials = round2(mats.reduce((sum, m) => sum + m.amount, 0) + manualMats.reduce((sum, m) => sum + m.amount, 0));

  const labourRows = (lot.labour || []).map((l) => {
    const emp = employees.find((e) => e.id === l.employeeId);
    const rate = employeeHourlyRate(emp, s);
    const hours = num(l.hours);
    return { ...l, rate, hours, amount: round2(hours * rate) };
  });
  const hours = round2(labourRows.reduce((sum, l) => sum + l.hours, 0));
  const labour = round2(labourRows.reduce((sum, l) => sum + l.amount, 0));

  // Product value = quantity produced x product selling price (from the product list).
  const qty = num(lot.outputQty);
  const product = products.find((p) => String(p.id) === String(lot.productId));
  const productValue = round2(qty * num(product?.price));
  const overheadAuto = round2(s.overheadMethod === 'value' ? productValue * s.overheadRate / 100 : hours * s.overheadRate);
  const overheadExtra = round2((lot.overheadExtra || []).reduce((sum, o) => sum + num(o.amount), 0));
  // Overhead is entered as lines in overheadExtra (via the "+ คำนวณ Overhead" modal or typed by hand).
  // overheadAuto is only a reference value shown in the modal, it is not added again.
  const overhead = overheadExtra;

  const total = round2(materials + labour + overhead);
  const costPerUnit = qty > 0 ? round2(total / qty) : 0;
  // Sale price per unit = product selling price (ราคาขาย); sale value = price x qty; profit per unit = price - cost per unit.
  const unitPrice = round2(num(product?.price));
  const saleValue = productValue;
  const profitPerUnit = round2(unitPrice - costPerUnit);
  return { mats, manualMats, labourRows, materials, hours, labour, productValue, overheadAuto, overheadExtra, overhead, total, qty, costPerUnit, unitPrice, saleValue, profitPerUnit };
}

// Returns an error message, or '' when the lot can be saved.
export function validateLot(lot, existing = [], editingId = null) {
  const no = String(lot.no || '').trim();
  if (!no) return 'กรุณากรอกเลขที่ล็อต (Lot No. is required)';
  if (existing.some((l) => String(l.no).trim() === no && l.id !== editingId)) return `เลขที่ล็อต ${no} มีอยู่แล้ว`;
  if (!lot.productId) return 'กรุณาเลือกสินค้าที่ผลิต (Product is required)';
  if (!lot.startDate) return 'กรุณาเลือกวันที่เริ่มผลิต (Start date is required)';
  if (lot.status === 'closed' && !lot.endDate) return 'กรุณาระบุวันที่เสร็จเมื่อปิดล็อต (End date is required)';
  if (lot.endDate && String(lot.endDate) < String(lot.startDate)) return 'วันที่เสร็จต้องไม่ก่อนวันที่เริ่มผลิต';
  if (String(lot.outputQty ?? '').trim() === '' || num(lot.outputQty) <= 0) return 'กรุณากรอกจำนวนที่ผลิตได้ (ต้องมากกว่า 0)';
  if (!String(lot.unit || '').trim()) return 'กรุณาเลือกหน่วย (Unit is required)';
  if (num(lot.outputQty) < 0) return 'จำนวนที่ผลิตได้ต้องไม่ติดลบ';
  for (const m of lot.manualMaterials || []) {
    if (!m.productId) return 'กรุณาเลือกวัตถุดิบทุกแถวที่เพิ่มเอง (Material is required)';
    if (String(m.qty ?? '').trim() === '' || num(m.qty) <= 0) return 'กรุณากรอกจำนวนวัตถุดิบทุกแถว (ต้องมากกว่า 0)';
    if (String(m.unitCost ?? '').trim() === '') return 'กรุณากรอกต้นทุนต่อหน่วยของวัตถุดิบทุกแถว';
    if (num(m.unitCost) < 0) return 'ต้นทุนต่อหน่วยวัตถุดิบต้องไม่ติดลบ';
  }
  for (const l of lot.labour || []) {
    if (!l.employeeId) return 'กรุณาเลือกชื่อพนักงานทุกแถวของค่าแรง';
    if (String(l.hours ?? '').trim() === '' || num(l.hours) <= 0) return 'กรุณากรอกชั่วโมงทำงานทุกแถวของค่าแรง (ต้องมากกว่า 0)';
  }
  for (const o of lot.overheadExtra || []) {
    if (!String(o.name || '').trim()) return 'กรุณากรอกชื่อรายการค่าใช้จ่ายอื่นทุกแถว';
    if (String(o.amount ?? '').trim() === '') return 'กรุณากรอกจำนวนเงินของค่าใช้จ่ายอื่นทุกแถว';
    if (num(o.amount) < 0) return 'ค่าใช้จ่ายต้องไม่ติดลบ';
  }
  return '';
}

export function normalizeLots(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((l) => l && l.id != null);
}

// Summary across lots: count, total cost and output quantity.
export function lotsSummary(lots, ctx) {
  // ctx: { movements, employees, products, settings }
  return lots.reduce((acc, lot) => {
    const t = lotTotals(lot, ctx);
    acc.count += 1;
    acc.total = round2(acc.total + t.total);
    acc.outputQty = round2(acc.outputQty + t.qty);
    return acc;
  }, { count: 0, total: 0, outputQty: 0 });
}
