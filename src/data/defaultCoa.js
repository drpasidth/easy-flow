// Default chart of accounts (current chart, all opening balances set to 0).
// Used for new installs and by server/reset-to-default.mjs.
export const DEFAULT_COA = [
  {
    "code": "1000",
    "nameTh": "สินทรัพย์",
    "nameEn": "asset",
    "type": "asset",
    "header": true,
    "postable": false,
    "parentCode": "",
    "openingBalance": 0
  },
  {
    "code": "1100",
    "nameTh": "สินทรัพย์หมุนเวียน",
    "nameEn": "asset",
    "type": "asset",
    "header": true,
    "postable": false,
    "parentCode": "1000",
    "openingBalance": 0
  },
  {
    "code": "1101",
    "nameTh": "เงินสด",
    "nameEn": "Cash",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1102",
    "nameTh": "เงินฝากธนาคารกสิกรไทย-ออมทรัพย์ 049-1-37192-7",
    "nameEn": "Saving Bank Account",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1103",
    "nameTh": "เงินฝากธนาคารกสิกรไทย-กระแสรายวัน 049-1-77390-1",
    "nameEn": "Current Bank Account",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1104",
    "nameTh": "เงินฝากประจำ",
    "nameEn": "Fixed Bank Account",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1105",
    "nameTh": "เงินเบิกเกินบัญชีธนาคาร",
    "nameEn": "O.D.",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1106",
    "nameTh": "เงินสดย่อย",
    "nameEn": "Petty Cash",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1110",
    "nameTh": "ลูกหนี้การค้า",
    "nameEn": "Account Receivables",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1111",
    "nameTh": "ค่าเผื่อหนี้สงสัยจะสูญ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1112",
    "nameTh": "ตั๋วเงินรับ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1113",
    "nameTh": "ลูกหนี้อื่น",
    "nameEn": "Other Receivables",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1120",
    "nameTh": "สินค้าคงเหลือ",
    "nameEn": "Inventory",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1121",
    "nameTh": "วัตถุดิบ",
    "nameEn": "Raw Materials",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1122",
    "nameTh": "งานระหว่างทำ",
    "nameEn": "Work in process",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1123",
    "nameTh": "สินค้าสำเร็จรูป",
    "nameEn": "Finished Goods",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1124",
    "nameTh": "วัสดุสิ้นเปลือง",
    "nameEn": "Consumable Items",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1130",
    "nameTh": "เงินทดรองจ่าย",
    "nameEn": "Allowances",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1131",
    "nameTh": "รายได้ค้างรับ",
    "nameEn": "Accrued Revenue",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1132",
    "nameTh": "ค่าใช้จ่ายจ่ายล่วงหน้า",
    "nameEn": "Advance Payment",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1133",
    "nameTh": "ภาษีมูลค่าเพิ่มซื้อ (VAT Input)",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1134",
    "nameTh": "ภาษีหัก ณ ที่จ่ายถูกหัก",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1140",
    "nameTh": "ลูกหนี้อื่น",
    "nameEn": "Other receivables",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1150",
    "nameTh": "สินค้าคงเหลือ",
    "nameEn": "Inventories",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1160",
    "nameTh": "ภาษีซื้อ",
    "nameEn": "Input VAT",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1170",
    "nameTh": "ภาษีหัก ณ ที่จ่ายล่วงหน้า",
    "nameEn": "Withholding tax receivable",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1100",
    "openingBalance": 0
  },
  {
    "code": "1200",
    "nameTh": "ลูกหนี้การค้า",
    "nameEn": "asset",
    "type": "asset",
    "header": true,
    "postable": false,
    "parentCode": "1100",
    "salesRole": "AR",
    "openingBalance": 0
  },
  {
    "code": "1201",
    "nameTh": "ที่ดิน",
    "nameEn": "Land",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1202",
    "nameTh": "อาคาร",
    "nameEn": "Buildings",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1203",
    "nameTh": "ค่าเสื่อมราคาสะสม-อาคาร",
    "nameEn": "Accumulated - Buildings",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1204",
    "nameTh": "เครื่องจักรและอุปกรณ์",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1205",
    "nameTh": "ค่าเสื่อมราคาสะสม-เครื่องจักร",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1206",
    "nameTh": "ยานพาหนะ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1207",
    "nameTh": "ค่าเสื่อมราคาสะสม-ยานพาหนะ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1208",
    "nameTh": "เฟอร์นิเจอร์และอุปกรณ์สำนักงาน",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1209",
    "nameTh": "ค่าเสื่อมราคาสะสม-เฟอร์นิเจอร์",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1210",
    "nameTh": "คอมพิวเตอร์และอุปกรณ์ IT",
    "nameEn": "asset",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1200",
    "openingBalance": 0
  },
  {
    "code": "1211",
    "nameTh": "ค่าเสื่อมราคาสะสม-คอมพิวเตอร์",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1220",
    "nameTh": "สินทรัพย์ไม่มีตัวตน",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1221",
    "nameTh": "ค่าตัดจำหน่ายสะสม-สินทรัพย์ไม่มีตัวตน",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1230",
    "nameTh": "เงินลงทุนระยะยาว",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1240",
    "nameTh": "เงินมัดจำและเงินประกัน",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1290",
    "nameTh": "ค่าเสื่อมราคาสะสม",
    "nameEn": "Accumulated depreciation",
    "type": "asset",
    "header": false,
    "postable": true,
    "parentCode": "1200",
    "openingBalance": 0
  },
  {
    "code": "1300",
    "nameTh": "สินค้าคงเหลือ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1100",
    "postable": false,
    "header": true,
    "openingBalance": 0
  },
  {
    "code": "1301",
    "nameTh": "สินค้าคงเหลือ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1300",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1400",
    "nameTh": "สินทรัพย์หมุนเวียนอื่น",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1100",
    "postable": false,
    "header": true,
    "openingBalance": 0
  },
  {
    "code": "1401",
    "nameTh": "ภาษีมูลค่าเพิ่มซื้อรอเครดิต",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1400",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1402",
    "nameTh": "ภาษีหัก ณ ที่จ่ายรอเครดิต",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1400",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1403",
    "nameTh": "เงินมัดจำจ่าย",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1400",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1500",
    "nameTh": "สินทรัพย์ไม่หมุนเวียน",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1000",
    "postable": false,
    "header": true,
    "openingBalance": 0
  },
  {
    "code": "1501",
    "nameTh": "ที่ดิน อาคาร และอุปกรณ์",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1500",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1502",
    "nameTh": "ค่าเสื่อมราคาสะสม",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1500",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1700",
    "nameTh": "เงินประกัน",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "1800",
    "nameTh": "เงินทดลองจ่ายกรรมการ",
    "nameEn": "asset",
    "type": "asset",
    "parentCode": "1000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2000",
    "nameTh": "หนี้สิน",
    "nameEn": "liability",
    "type": "liability",
    "header": true,
    "postable": false,
    "parentCode": "",
    "openingBalance": 0
  },
  {
    "code": "2100",
    "nameTh": "หนี้สินหมุนเวียน",
    "nameEn": "liability",
    "type": "liability",
    "header": true,
    "postable": false,
    "parentCode": "2000",
    "openingBalance": 0
  },
  {
    "code": "2101",
    "nameTh": "เจ้าหนี้การค้า",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2102",
    "nameTh": "ตั๋วเงินจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2103",
    "nameTh": "เจ้าหนี้อื่น",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2104",
    "nameTh": "เงินกู้ยืมระยะสั้น",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2105",
    "nameTh": "ส่วนของเงินกู้ระยะยาวที่ถึงกำหนดชำระภายใน 1 ปี",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2110",
    "nameTh": "ค่าใช้จ่ายค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "header": false,
    "postable": true,
    "parentCode": "2100",
    "openingBalance": 0
  },
  {
    "code": "2111",
    "nameTh": "เงินเดือนค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2112",
    "nameTh": "ดอกเบี้ยค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2113",
    "nameTh": "รายได้รับล่วงหน้า",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2120",
    "nameTh": "ภาษีมูลค่าเพิ่มขาย (VAT Output)",
    "nameEn": "liability",
    "type": "liability",
    "header": false,
    "postable": true,
    "parentCode": "2100",
    "openingBalance": 0
  },
  {
    "code": "2121",
    "nameTh": "ภาษีหัก ณ ที่จ่ายนำส่ง",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2122",
    "nameTh": "ภาษีเงินได้นิติบุคคลค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2123",
    "nameTh": "ประกันสังคมค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2135",
    "nameTh": "เงินประกันสังคมค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2150",
    "nameTh": "ภาษีขาย",
    "nameEn": "Sales VAT",
    "type": "liability",
    "header": false,
    "postable": true,
    "salesRole": "OUTPUT_VAT",
    "parentCode": "2100",
    "openingBalance": 0
  },
  {
    "code": "2160",
    "nameTh": "ภาษีหัก ณ ที่จ่ายค้างจ่าย",
    "nameEn": "Withholding tax payable",
    "type": "liability",
    "header": false,
    "postable": true,
    "parentCode": "2100",
    "openingBalance": 0
  },
  {
    "code": "2170",
    "nameTh": "รับล่วงหน้าจากลูกค้า",
    "nameEn": "Customer advances",
    "type": "liability",
    "header": false,
    "postable": true,
    "salesRole": "ADVANCE",
    "parentCode": "2100",
    "openingBalance": 0
  },
  {
    "code": "2200",
    "nameTh": "ภาษีและค่าใช้จ่ายค้างจ่าย",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2100",
    "postable": false,
    "header": true,
    "openingBalance": 0
  },
  {
    "code": "2201",
    "nameTh": "เงินกู้ยืมระยะยาว",
    "nameEn": "Long term loan",
    "type": "liability",
    "parentCode": "2200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2202",
    "nameTh": "หุ้นกู้",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2203",
    "nameTh": "ภาระผูกพันผลประโยชน์พนักงาน",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2204",
    "nameTh": "เงินประกันผลงาน",
    "nameEn": "liability",
    "type": "liability",
    "parentCode": "2200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "2205",
    "nameTh": "เงินมัดจำจากลูกค้า",
    "nameEn": "Deposit from Customers",
    "type": "liability",
    "parentCode": "2200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3000",
    "nameTh": "ส่วนของผู้ถือหุ้น",
    "nameEn": "equity",
    "type": "equity",
    "header": true,
    "postable": false,
    "parentCode": "",
    "openingBalance": 0
  },
  {
    "code": "3001",
    "nameTh": "ทุนจดทะเบียน",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3002",
    "nameTh": "กำไรสะสม",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3003",
    "nameTh": "กำไร (ขาดทุน) สุทธิ",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3100",
    "nameTh": "ทุนจดทะเบียน",
    "nameEn": "Registered capital",
    "type": "equity",
    "header": true,
    "postable": false,
    "parentCode": "3000",
    "openingBalance": 0
  },
  {
    "code": "3101",
    "nameTh": "ทุนจดทะเบียน",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3102",
    "nameTh": "ทุนที่ออกและชำระแล้ว",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3103",
    "nameTh": "ส่วนเกินมูลค่าหุ้น",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3110",
    "nameTh": "กำไรสะสม",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3111",
    "nameTh": "กำไร(ขาดทุน)สะสม-ยกมา",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3112",
    "nameTh": "กำไร(ขาดทุน)สุทธิประจำปี",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3120",
    "nameTh": "สำรองตามกฎหมาย",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3130",
    "nameTh": "เงินถอน (สำหรับห้างฯ)",
    "nameEn": "equity",
    "type": "equity",
    "parentCode": "3100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "3200",
    "nameTh": "กำไรสะสม",
    "nameEn": "Retained earnings",
    "type": "equity",
    "header": false,
    "postable": true,
    "parentCode": "3000",
    "openingBalance": 0
  },
  {
    "code": "4000",
    "nameTh": "รายได้",
    "nameEn": "revenue",
    "type": "revenue",
    "header": true,
    "postable": false,
    "parentCode": "",
    "openingBalance": 0
  },
  {
    "code": "4001",
    "nameTh": "รายได้จากการขาย",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4002",
    "nameTh": "รายได้อื่น",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4100",
    "nameTh": "รายได้จากการขาย",
    "nameEn": "Sales revenue",
    "type": "revenue",
    "header": true,
    "postable": false,
    "parentCode": "4000",
    "openingBalance": 0
  },
  {
    "code": "4101",
    "nameTh": "รายได้จากการขายสินค้า",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4100",
    "postable": true,
    "header": false,
    "salesRole": "REVENUE",
    "openingBalance": 0
  },
  {
    "code": "4102",
    "nameTh": "รายได้จากการให้บริการ",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4103",
    "nameTh": "รายได้จากสัญญา",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4110",
    "nameTh": "ส่วนลดการค้าให้ลูกค้า (Dr)",
    "nameEn": "revenue",
    "type": "revenue",
    "header": false,
    "postable": true,
    "salesRole": "DISCOUNT",
    "parentCode": "4100",
    "openingBalance": 0
  },
  {
    "code": "4111",
    "nameTh": "สินค้าที่ลูกค้าส่งคืน (Dr)",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4120",
    "nameTh": "ให้บริการ",
    "nameEn": "Service revenue",
    "type": "revenue",
    "header": false,
    "postable": true,
    "parentCode": "4100",
    "openingBalance": 0
  },
  {
    "code": "4200",
    "nameTh": "ส่วนลดและรายการหักจากรายได้",
    "nameEn": "Sales deductions",
    "type": "revenue",
    "header": true,
    "postable": false,
    "parentCode": "4000",
    "openingBalance": 0
  },
  {
    "code": "4201",
    "nameTh": "ดอกเบี้ยรับ",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4202",
    "nameTh": "เงินปันผลรับ",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4203",
    "nameTh": "กำไรจากการจำหน่ายสินทรัพย์",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4204",
    "nameTh": "รายได้อื่น",
    "nameEn": "revenue",
    "type": "revenue",
    "parentCode": "4200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "4210",
    "nameTh": "ส่วนลดการค้า",
    "nameEn": "Trade discount",
    "type": "revenue",
    "header": false,
    "postable": true,
    "salesRole": "DISCOUNT",
    "parentCode": "4200",
    "openingBalance": 0
  },
  {
    "code": "4220",
    "nameTh": "ส่วนลดเงินสด",
    "nameEn": "Cash discount",
    "type": "revenue",
    "header": false,
    "postable": true,
    "parentCode": "4200",
    "openingBalance": 0
  },
  {
    "code": "4230",
    "nameTh": "รับคืนสินค้า",
    "nameEn": "Sales returns",
    "type": "revenue",
    "header": false,
    "postable": true,
    "salesRole": "RETURN",
    "parentCode": "4200",
    "openingBalance": 0
  },
  {
    "code": "4900",
    "nameTh": "รายได้อื่น",
    "nameEn": "Other income",
    "type": "revenue",
    "header": true,
    "postable": false,
    "parentCode": "4000",
    "openingBalance": 0
  },
  {
    "code": "4910",
    "nameTh": "ดอกเบี้ยรับ",
    "nameEn": "Interest income",
    "type": "revenue",
    "header": false,
    "postable": true,
    "parentCode": "4900",
    "openingBalance": 0
  },
  {
    "code": "5000",
    "nameTh": "ต้นทุนขาย",
    "nameEn": "cogs",
    "type": "expense",
    "header": true,
    "postable": false,
    "parentCode": "",
    "openingBalance": 0
  },
  {
    "code": "5101",
    "nameTh": "ต้นทุนสินค้าขาย",
    "nameEn": "cogs",
    "type": "expense",
    "parentCode": "5000",
    "postable": true,
    "header": false,
    "salesRole": "COGS",
    "openingBalance": 0
  },
  {
    "code": "5102",
    "nameTh": "ต้นทุนวัตถุดิบ",
    "nameEn": "cogs",
    "type": "expense",
    "parentCode": "5000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "5103",
    "nameTh": "ค่าแรงทางตรง",
    "nameEn": "cogs",
    "type": "expense",
    "parentCode": "5000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "5104",
    "nameTh": "ค่าโสหุ้ยการผลิต",
    "nameEn": "cogs",
    "type": "expense",
    "parentCode": "5000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "5105",
    "nameTh": "ต้นทุนการให้บริการ",
    "nameEn": "cogs",
    "type": "expense",
    "parentCode": "5000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6000",
    "nameTh": "ค่าใช้จ่าย",
    "nameEn": "expense",
    "type": "expense",
    "header": true,
    "postable": false,
    "parentCode": "",
    "openingBalance": 0
  },
  {
    "code": "6001",
    "nameTh": "เงินเดือนและค่าแรง",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6002",
    "nameTh": "ค่าเช่า",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6003",
    "nameTh": "ค่าสาธารณูปโภค",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6004",
    "nameTh": "ค่าเสื่อมราคา",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6005",
    "nameTh": "ค่าใช้จ่ายในการขาย",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6006",
    "nameTh": "ค่าใช้จ่ายในการบริหาร",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6007",
    "nameTh": "ค่าใช้จ่ายอื่น",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6008",
    "nameTh": "ค่าไฟฟ้า",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6000",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6100",
    "nameTh": "ค่าโสหุ้ย",
    "nameEn": "expense",
    "type": "expense",
    "header": true,
    "postable": false,
    "parentCode": "6000",
    "openingBalance": 0
  },
  {
    "code": "6101",
    "nameTh": "เงินเดือนพนักงานขาย",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6102",
    "nameTh": "ค่านายหน้า",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6103",
    "nameTh": "ค่าโฆษณาและส่งเสริมการขาย",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6104",
    "nameTh": "ค่าขนส่งสินค้าออก",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6105",
    "nameTh": "ค่าบรรจุภัณฑ์",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6100",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6110",
    "nameTh": "ค่าขนส่ง",
    "nameEn": "Freight",
    "type": "expense",
    "header": false,
    "postable": true,
    "parentCode": "6100",
    "openingBalance": 0
  },
  {
    "code": "6120",
    "nameTh": "ค่าคอมมิชชั่นขาย",
    "nameEn": "Sales commission",
    "type": "expense",
    "header": false,
    "postable": true,
    "parentCode": "6100",
    "openingBalance": 0
  },
  {
    "code": "6200",
    "nameTh": "ค่าใช้จ่ายบุคคลากร",
    "nameEn": "expense",
    "type": "expense",
    "header": true,
    "postable": false,
    "parentCode": "6000",
    "openingBalance": 0
  },
  {
    "code": "6201",
    "nameTh": "เงินเดือนผู้บริหารและพนักงานสำนักงาน",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6202",
    "nameTh": "โบนัสและค่าตอบแทนพิเศษ",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6203",
    "nameTh": "ประกันสังคม (ส่วนนายจ้าง)",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6204",
    "nameTh": "กองทุนสำรองเลี้ยงชีพ (ส่วนนายจ้าง)",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6205",
    "nameTh": "ค่าเช่า",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6206",
    "nameTh": "ค่าสาธารณูปโภค (ไฟฟ้า น้ำ โทรศัพท์)",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6207",
    "nameTh": "ค่าซ่อมแซมและบำรุงรักษา",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6208",
    "nameTh": "ค่าเสื่อมราคา",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6209",
    "nameTh": "ค่าตัดจำหน่าย",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6210",
    "nameTh": "ค่าเบี้ยประกันภัย",
    "nameEn": "expense",
    "type": "expense",
    "header": false,
    "postable": true,
    "parentCode": "6200",
    "openingBalance": 0
  },
  {
    "code": "6211",
    "nameTh": "ค่าวัสดุสำนักงาน",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6212",
    "nameTh": "ค่าเดินทางและพาหนะ",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6213",
    "nameTh": "ค่าอาหารและบันเทิง",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6214",
    "nameTh": "ค่าธรรมเนียมวิชาชีพ (บัญชี/กฎหมาย)",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6215",
    "nameTh": "ค่าที่ปรึกษา",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6216",
    "nameTh": "หนี้สูญและหนี้สงสัยจะสูญ",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6217",
    "nameTh": "ค่าใช้จ่ายอื่น",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6218",
    "nameTh": "ค่าใช้จ่าย Cloud Servers/AI",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6200",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6220",
    "nameTh": "ค่าเช่า",
    "nameEn": "Rent",
    "type": "expense",
    "header": false,
    "postable": true,
    "parentCode": "6200",
    "openingBalance": 0
  },
  {
    "code": "6300",
    "nameTh": "ค่าเสื่อมราคา",
    "nameEn": "Depreciation",
    "type": "expense",
    "header": true,
    "postable": false,
    "parentCode": "6000",
    "openingBalance": 0
  },
  {
    "code": "6301",
    "nameTh": "ดอกเบี้ยจ่าย",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6300",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6302",
    "nameTh": "ค่าธรรมเนียมธนาคาร",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6300",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6303",
    "nameTh": "ขาดทุนจากอัตราแลกเปลี่ยน",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6300",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6304",
    "nameTh": "ขาดทุนจากการจำหน่ายสินทรัพย์",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6300",
    "postable": true,
    "header": false,
    "openingBalance": 0
  },
  {
    "code": "6400",
    "nameTh": "ดอกเบี้ยจ่าย",
    "nameEn": "Interest expense",
    "type": "expense",
    "header": true,
    "postable": false,
    "parentCode": "6000",
    "openingBalance": 0
  },
  {
    "code": "6401",
    "nameTh": "ภาษีเงินได้นิติบุคคล",
    "nameEn": "expense",
    "type": "expense",
    "parentCode": "6400",
    "postable": true,
    "header": false,
    "openingBalance": 0
  }
];
