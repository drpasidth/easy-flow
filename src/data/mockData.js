import { DEFAULT_PRODUCT_UNITS } from '../utils/productUnits';

export const VAT_RATE = 0.07;

export const STATUS_LABELS = {
  draft: 'ร่าง',
  confirmed: 'ยืนยัน',
  partial: 'ส่งบางส่วน',
  delivered: 'ส่งครบ',
  invoiced: 'ออกใบกำกับแล้ว',
  cancelled: 'ยกเลิก',
};

export const customers = [
  { id: '1', name: 'บริษัท เอบีซี จำกัด', taxId: '0105555000123', address: '123 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110', phone: '02-123-4567' },
  { id: '2', name: 'ห้างสรรพสินค้า XYZ', taxId: '0105555000456', address: '456 ถนนรัชดาภิเษก แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400', phone: '02-234-5678' },
  { id: '3', name: 'ร้านค้า ออนไลน์ จำกัด', taxId: '0105555000789', address: '789 ถนนพระราม 4 แขวงทุ่งมหาเมฆ เขตสาทร กรุงเทพมหานคร 10120', phone: '02-345-6789' },
];

export const employees = [
  { id: '1', name: 'สมชาย ใจดี', position: 'พนักงานขาย', phone: '081-111-2222' },
  { id: '2', name: 'สoming สมใจ', position: 'พนักงานขาย', phone: '082-222-3333' },
  { id: '3', name: 'ณัฐนันท์ รักงาน', position: 'หัวหน้าแผนกขาย', phone: '083-333-4444' },
];

export const products = [
  { id: '1', code: 'P001', name: 'คอมพิวเตอร์โน้ตบุ๊ก ดีลักซ์', unit: 'เครื่อง', price: 35000, taxId: '' },
  { id: '2', code: 'P002', name: 'เมาส์ไร้สาย ergonomic', unit: 'ชิ้น', price: 850 },
  { id: '3', code: 'P003', name: 'คีย์บอร์ด mécanique', unit: 'ชิ้น', price: 2200 },
  { id: '4', code: 'P004', name: 'จอภาพ 24 นิ้ว Full HD', unit: 'เครื่อง', price: 5500 },
  { id: '5', code: 'P005', name: 'ฮาร์ดดิสก์ภายนอก 1TB', unit: 'ชิ้น', price: 1800 },
  { id: '6', code: 'P006', name: 'กล้องเว็บแคม Full HD', unit: 'ชิ้น', price: 1500 },
  { id: '7', code: 'P007', name: 'สาย USB-C to USB-A', unit: 'เส้น', price: 250 },
  { id: '8', code: 'P008', name: 'กระเป๋าโน้ตบุ๊ก 15.6 นิ้ว', unit: 'ใบ', price: 950 },
];

export const defaultCompany = {
  name_th: 'บริษัท อีซี่ ฟู้ด - จำกัด',
  name_en: 'Easy-Flow Co., Ltd.',
  address_th: '123/45 ถนนรัชดาภิเษก แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400',
  address_en: '123/45 Ratchadaphisek Rd, Din Daeng, Bangkok 10400',
  taxId: '0105555000999',
  phone: '02-123-4567',
  vatRate: '7.00',
  productUnits: DEFAULT_PRODUCT_UNITS,
  budgetYear: String(new Date().getFullYear()),
  budgetYearStartMonth: '1',
  accentColor: '#7c3aed',
  showSignature: true,
  showStamp: true,
  logoImage: '',
  signatureImage: '',
  sealImage: '',
  // Print layout preferences (per document type)
  quotationLayout: 'v3',
  invoiceLayout: 'v3',
  receiptLayout: 'v3',
  creditNoteLayout: 'v3',
  debitNoteLayout: 'v3',
  salesOrderLayout: 'v3',
  purchaseOrderLayout: 'v1',
  deliveryNoteLayout: 'v3',
};
