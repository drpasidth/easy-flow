// Withholding tax (หัก ณ ที่จ่าย) helpers. Used by Payment Orders (ใบสั่งจ่าย) and the Tax > WHT form.
// Income types follow ภ.ง.ด.3 / 53 (มาตรา 40). Rates are defaults only; the user can change them per line.

export const WHT_INCOME_TYPES = [
  // Items 1-6 use the wording printed on the 50 ทวิ form (หนังสือรับรองหัก ณ ที่จ่าย).
  { code: '1', label: 'เงินเดือน ค่าจ้าง เบี้ยเลี้ยง โบนัส ฯลฯ ตามมาตรา 40 (1)', rate: 0 },
  { code: '2', label: 'ค่าธรรมเนียม ค่านายหน้า ฯลฯ ตามมาตรา 40 (2)', rate: 3 },
  { code: '3', label: 'ค่าแห่งลิขสิทธิ์ ฯลฯ ตามมาตรา 40 (3)', rate: 3 },
  { code: '4', label: 'ดอกเบี้ย เงินปันผล เงินส่วนแบ่งกำไร ฯลฯ ตามมาตรา 40 (4)', rate: 15 },
  { code: '5', label: 'การจ่ายเงินได้ตามคำสั่งกรมสรรพากรตามมาตรา 3 เตรส เช่น รางวัล ส่วนลด ค่าโฆษณา ค่าเช่า ค่าขนส่ง ค่าบริการ ฯลฯ', rate: 5 },
  { code: '6', label: 'อื่น ๆ (ระบุ)', rate: 3 },
  { code: '7', label: 'ค่ารับเหมา (ม.40(7))', rate: 3 },
  { code: '8', label: 'อื่น ๆ (ม.40(8))', rate: 3 },
];

export const WHT_FORMS = {
  pnd3: 'ภ.ง.ด.3 (บุคคลธรรมดา)',
  pnd53: 'ภ.ง.ด.53 (นิติบุคคล)',
};

export const WHT_CONDITIONS = {
  '1': 'หัก ณ ที่จ่าย',
  '2': 'ออกให้ตลอดไป',
  '3': 'ออกให้ครั้งเดียว',
};

export const incomeTypeOf = (code) => WHT_INCOME_TYPES.find((t) => t.code === String(code)) || null;

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const whtAmountOf = (amount, rate) => r2((Number(amount) || 0) * (Number(rate) || 0) / 100);

// Payment order items -> WHT records (one record per item that has WHT enabled).
// Records are linked to the order with sourceId = "PY:<orderId>:<itemKey>" so they can be replaced on re-save.
export function whtRecordsFromPaymentOrder(order) {
  return (order.items || [])
    .filter((it) => it.whtEnabled && incomeTypeOf(it.incomeType) && Number(it.whtAmount) > 0)
    .map((it) => ({
      id: `${order.id}-${it.key}`,
      sourceId: `PY:${order.id}:${it.key}`,
      sourceNo: order.no,
      formType: 'pnd53',
      payeeName: order.vendorName || '',
      payeeTaxId: order.payeeTaxId || '',
      payeeAddress: order.payeeAddress || '',
      payDate: order.date || '',
      incomeType: String(it.incomeType),
      incomeDesc: it.description || '',
      amountPaid: r2(it.amount),
      rate: Number(it.whtRate) || 0,
      taxWithheld: r2(it.whtAmount),
      condition: '1',
      certNo: '',
      note: `จากใบสั่งจ่าย ${order.no}`,
    }));
}

export const isPaymentOrderRecord = (rec, orderId) => String(rec.sourceId || '').startsWith(`PY:${orderId}:`);
