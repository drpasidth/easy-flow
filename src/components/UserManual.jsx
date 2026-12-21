import React, { useRef, useState } from 'react';
import html2pdf from 'html2pdf.js';
import { useI18n } from '../i18n/i18n';

// Each topic has English (en) and Thai (th) text. The page shows the language chosen in the language bar.
// steps = numbered how-to steps, tips = short notes, img = optional diagram in public/manual/.
const SECTIONS = [
  {
    title: { en: '1. Getting started', th: '1. เริ่มต้นใช้งาน' },
    topics: [
      {
        title: { en: 'Log in and screen layout', th: 'การเข้าสู่ระบบและหน้าจอ' },
        body: {
          en: 'Enter your username and password on the login screen. After you log in, the screen has a menu on the left and a page on the right. The menu shows only the pages your role is allowed to use. Each page has a title at the top and action buttons on the page.',
          th: 'กรอกชื่อผู้ใช้และรหัสผ่านที่หน้าจอเข้าสู่ระบบ เมื่อเข้าสู่ระบบแล้ว หน้าจอจะมีเมนูทางซ้ายและหน้าเนื้อหาทางขวา เมนูจะแสดงเฉพาะหน้าที่สิทธิ์ของคุณอนุญาต แต่ละหน้ามีหัวข้อด้านบนและปุ่มดำเนินการในหน้า',
        },
        steps: {
          en: ['Open the program in your browser and enter your username and password.', 'Look at the menu on the left. Click a group name (for example Sales) to open its pages.', 'Click a page name to open that page.'],
          th: ['เปิดโปรแกรมในเบราว์เซอร์แล้วกรอกชื่อผู้ใช้และรหัสผ่าน', 'ดูเมนูทางซ้าย คลิกชื่อกลุ่ม (เช่น Sales) เพื่อเปิดรายการหน้าย่อย', 'คลิกชื่อหน้าเพื่อเปิดหน้านั้น'],
        },
        img: 'screen-layout.svg',
      },
      {
        title: { en: 'Switch language (Thai / English)', th: 'การเปลี่ยนภาษา (ไทย / English)' },
        body: {
          en: 'The button at the top of the menu switches the program between Thai and English. Menu labels, page titles and buttons change. Your choice is saved on this computer, so the program opens in the same language next time. Text you type yourself (customer names, notes) does not change.',
          th: 'ปุ่มที่ด้านบนของเมนูใช้สลับโปรแกรมระหว่างภาษาไทยและอังกฤษ ชื่อเมนู หัวข้อหน้า และปุ่มต่าง ๆ จะเปลี่ยนตาม ระบบจะจำค่าที่เลือกไว้ในเครื่องนี้ ครั้งต่อไปจะเปิดด้วยภาษาเดิม ข้อความที่คุณพิมพ์เอง (ชื่อลูกค้า หมายเหตุ) จะไม่เปลี่ยน',
        },
        steps: {
          en: ['Click "ไทย / TH" (or "English / EN") under the Easy-Flow name.', 'Check that the menu and page titles now show the new language.'],
          th: ['คลิกปุ่ม "English / EN" (หรือ "ไทย / TH") ใต้ชื่อ Easy-Flow', 'ตรวจสอบว่าเมนูและหัวข้อหน้าเปลี่ยนภาษาแล้ว'],
        },
      },
      {
        title: { en: 'Log out', th: 'การออกจากระบบ' },
        body: {
          en: 'Log out when you leave the computer, especially on a shared computer. The Log out button is at the bottom of the menu and shows your username.',
          th: 'ออกจากระบบทุกครั้งเมื่อจะไปจากเครื่อง โดยเฉพาะเครื่องที่ใช้ร่วมกัน ปุ่ม Log out อยู่ด้านล่างของเมนู และแสดงชื่อผู้ใช้ของคุณ',
        },
        steps: {
          en: ['Scroll to the bottom of the menu.', 'Click "Log out (your username)".'],
          th: ['เลื่อนไปด้านล่างสุดของเมนู', 'คลิก "Log out (ชื่อผู้ใช้)"'],
        },
      },
    ],
  },
  {
    title: { en: '2. Settings', th: '2. การตั้งค่า' },
    topics: [
      {
        title: { en: 'User Management (Admin only)', th: 'การจัดการผู้ใช้ (เฉพาะ Admin)' },
        body: {
          en: 'Admins add users and decide what each user may do. Each user has a role: Superuser, Admin or Staff. Admins have full access. Staff users get rights per module: View, Create, Edit and Delete. A new Staff user starts with View, Create and Edit, but not Delete.',
          th: 'Admin เป็นผู้เพิ่มผู้ใช้และกำหนดสิทธิ์ ผู้ใช้แต่ละคนมีบทบาท ได้แก่ Superuser, Admin หรือ Staff Admin มีสิทธิ์เต็ม ส่วน Staff จะได้สิทธิ์แยกตามโมดูล คือ ดู (View) เพิ่ม (Create) แก้ไข (Edit) และลบ (Delete) ผู้ใช้ Staff ใหม่จะได้สิทธิ์ ดู เพิ่ม และแก้ไข แต่ไม่มีสิทธิ์ลบ',
        },
        steps: {
          en: ['Open Settings > User Management.', 'Add a new user with a username, display name and password.', 'Choose the role. For Staff, tick the rights for each module.', 'Save. Ask the user to log in and check the menu.'],
          th: ['เปิด Settings > User Management', 'เพิ่มผู้ใช้ใหม่ โดยกรอกชื่อผู้ใช้ ชื่อที่แสดง และรหัสผ่าน', 'เลือกบทบาท ถ้าเป็น Staff ให้ติ๊กสิทธิ์ของแต่ละโมดูล', 'บันทึก แล้วให้ผู้ใช้เข้าระบบเพื่อตรวจสอบเมนู'],
        },
        tips: {
          en: ['If you remove a module right, its menu item disappears for that user.', 'Only Admins see the User Management and Activity Log pages.'],
          th: ['หากเอาสิทธิ์ของโมดูลออก เมนูของโมดูลนั้นจะหายไปสำหรับผู้ใช้คนนั้น', 'เฉพาะ Admin เท่านั้นที่เห็นหน้า User Management และ Activity Log'],
        },
      },
      {
        title: { en: 'Company Settings', th: 'ตั้งค่าบริษัท (Company Settings)' },
        body: {
          en: 'Company Settings holds your company name, address, tax ID, phone, logo and the default document colour. These details are printed at the top of quotations, invoices, receipts, sales orders, delivery notes and purchase orders. The page also has the email (SMTP) settings that the program uses to send documents by email. Superusers can reset budget-year data here.',
          th: 'หน้า Company Settings เก็บชื่อบริษัท ที่อยู่ เลขประจำตัวผู้เสียภาษี เบอร์โทร โลโก้ และสีหลักของเอกสาร ข้อมูลเหล่านี้จะพิมพ์ด้านบนของใบเสนอราคา ใบแจ้งหนี้ ใบเสร็จ ใบสั่งขาย ใบส่งของ และใบสั่งซื้อ หน้านี้ยังมีการตั้งค่าอีเมล (SMTP) ที่โปรแกรมใช้ส่งเอกสารทางอีเมล ผู้ใช้ระดับ Superuser สามารถรีเซ็ตข้อมูลปีงบประมาณได้ที่หน้านี้',
        },
        steps: {
          en: ['Open Settings > Company Settings.', 'Fill in the company name, address and tax ID. Upload a logo if needed (PNG recommended).', 'For a purchase-order signature or seal, import a PNG with a transparent background (max 1 MB).', 'Click Save Company. Check one printed document to confirm the details.'],
          th: ['เปิด Settings > Company Settings', 'กรอกชื่อบริษัท ที่อยู่ และเลขประจำตัวผู้เสียภาษี หากต้องการให้อัปโหลดโลโก้ (แนะนำไฟล์ PNG)', 'หากต้องการลายเซ็นหรือตราบริษัทในใบสั่งซื้อ ให้นำเข้าไฟล์ PNG พื้นหลังโปร่งใส (ไม่เกิน 1 MB)', 'กด Save Company แล้วพิมพ์เอกสารหนึ่งฉบับเพื่อตรวจสอบข้อมูล'],
        },
        tips: {
          en: ['Save Company after every change. Unsaved changes are not printed.', 'Use "Reset to Default" only if you want to clear all company fields.'],
          th: ['กด Save Company ทุกครั้งหลังแก้ไข ข้อมูลที่ยังไม่บันทึกจะไม่ถูกพิมพ์', 'ใช้ "Reset to Default" เฉพาะเมื่อต้องการล้างข้อมูลบริษัททั้งหมด'],
        },
      },
      {
        title: { en: 'Chart of Accounts', th: 'ผังบัญชี (Chart of Accounts)' },
        body: {
          en: 'The Chart of Accounts lists every account used in journals, with its code, Thai and English name, type and parent account. Accounts are grouped by parent, so a sub-account appears under its parent. Click "ดู" (View) on an account to see its ledger. Click Edit to change an account, which needs the Chart of Accounts Edit right. Superusers see a Delete button. An account can be deleted only if no journal line uses it and it has no sub-accounts. If either is true, the program shows a message and keeps the account.',
          th: 'ผังบัญชีแสดงบัญชีทั้งหมดที่ใช้ในสมุดรายวัน พร้อมรหัส ชื่อภาษาไทยและอังกฤษ ประเภท และบัญชีแม่ บัญชีย่อยจะแสดงอยู่ใต้บัญชีแม่ กด "ดู" ที่บัญชีเพื่อดูสมุดบัญชีแยกประเภท กด Edit เพื่อแก้ไขบัญชี ซึ่งต้องมีสิทธิ์แก้ไข Chart of Accounts ผู้ใช้ระดับ Superuser จะเห็นปุ่ม Delete บัญชีจะลบได้ก็ต่อเมื่อไม่มีรายการลงบัญชีใดใช้บัญชีนั้น และไม่มีบัญชีย่อย หากไม่ผ่านเงื่อนไข โปรแกรมจะแจ้งเตือนและเก็บบัญชีไว้',
        },
        steps: {
          en: ['Open Settings > Chart of Accounts.', 'Use the search box to find an account by code or name.', 'To see transactions, click "ดู" (View) on the account.', 'To delete (Superuser only): click Delete, then confirm. If the message says the account is used or has sub-accounts, remove those first.'],
          th: ['เปิด Settings > Chart of Accounts', 'ใช้ช่องค้นหาเพื่อหาบัญชีจากรหัสหรือชื่อ', 'หากต้องการดูรายการ ให้กด "ดู" ที่บัญชี', 'หากต้องการลบ (เฉพาะ Superuser): กด Delete แล้วยืนยัน ถ้าโปรแกรมแจ้งว่าบัญชีถูกใช้งานหรือมีบัญชีย่อย ให้จัดการรายการเหล่านั้นก่อน'],
        },
        tips: {
          en: ['Deleting an account does not change saved journal entries. Only accounts with no entries can be deleted.'],
          th: ['การลบบัญชีไม่เปลี่ยนรายการบัญชีที่บันทึกไว้ และลบได้เฉพาะบัญชีที่ยังไม่มีรายการ'],
        },
      },
      {
        title: { en: 'Currencies', th: 'สกุลเงิน (Currencies)' },
        body: {
          en: 'Currencies lists the currencies you can use on documents, with code, name and symbol. Add a currency when you bill or buy in a foreign currency.',
          th: 'หน้า Currencies แสดงสกุลเงินที่ใช้ในเอกสาร พร้อมรหัส ชื่อ และสัญลักษณ์ เพิ่มสกุลเงินเมื่อต้องการออกเอกสารหรือซื้อสินค้าเป็นเงินต่างประเทศ',
        },
        steps: {
          en: ['Open Settings > Currencies.', 'Add or edit a currency and click Save.'],
          th: ['เปิด Settings > Currencies', 'เพิ่มหรือแก้ไขสกุลเงิน แล้วกด Save'],
        },
      },
      {
        title: { en: 'Activity Log (Admin only)', th: 'ประวัติการใช้งาน (Activity Log, เฉพาะ Admin)' },
        body: {
          en: 'The Activity Log records changes made in the program: who did what and when. Use it to check who created, edited or deleted a document.',
          th: 'Activity Log บันทึกการเปลี่ยนแปลงในโปรแกรม ว่าใครทำอะไรและเมื่อไร ใช้ตรวจสอบว่าใครเป็นคนสร้าง แก้ไข หรือลบเอกสาร',
        },
        steps: {
          en: ['Open Settings > Activity Log.', 'Read the list from the newest entry down.'],
          th: ['เปิด Settings > Activity Log', 'อ่านรายการจากล่าสุดลงไป'],
        },
      },
    ],
  },
  {
    title: { en: '3. Contacts and Inventory', th: '3. ลูกค้า/ผู้ขาย และสินค้าคงคลัง' },
    topics: [
      {
        title: { en: 'Contacts (customers and vendors)', th: 'รายชื่อ (ลูกค้าและผู้ขาย)' },
        body: {
          en: 'Contacts stores your customers and vendors. Enter the name, tax ID, address, contact person, phone and email. Customers appear in the sales documents, and vendors appear in purchase orders. A tax ID and full address are needed for tax invoices.',
          th: 'Contacts เก็บรายชื่อลูกค้าและผู้ขาย กรอกชื่อ เลขประจำตัวผู้เสียภาษี ที่อยู่ ผู้ติดต่อ เบอร์โทร และอีเมล ลูกค้าจะแสดงในเอกสารขาย ส่วนผู้ขายจะแสดงในใบสั่งซื้อ ใบกำกับภาษีต้องใช้เลขประจำตัวผู้เสียภาษีและที่อยู่ครบถ้วน',
        },
        steps: {
          en: ['Open Contacts and click + New.', 'Choose the type (customer or vendor) and fill in the details.', 'Click Save. The contact is now available in the document forms.'],
          th: ['เปิด Contacts แล้วกด + New', 'เลือกประเภท (ลูกค้าหรือผู้ขาย) แล้วกรอกรายละเอียด', 'กด Save รายชื่อนี้จะใช้ได้ในฟอร์มเอกสารทันที'],
        },
      },
      {
        title: { en: 'Inventory / Products', th: 'สินค้า (Inventory / Products)' },
        body: {
          en: 'The product list holds each item with its code, name, unit, selling price, cost and stock on hand. Click a product to open its detail page, which shows its information and a QR code. The QR code opens the same product page when a phone scans it.',
          th: 'รายการสินค้าเก็บแต่ละรายการพร้อมรหัส ชื่อ หน่วยนับ ราคาขาย ต้นทุน และยอดคงเหลือ คลิกสินค้าเพื่อเปิดหน้ารายละเอียด ซึ่งแสดงข้อมูลและ QR code เมื่อโทรศัพท์สแกน QR code จะเปิดหน้ารายละเอียดของสินค้านั้น',
        },
        steps: {
          en: ['Open Inventory / Products and click + New.', 'Enter the name, unit, price and cost. The code is created from the categories (see the next topic).', 'Click Save. Click a product to view its QR code.'],
          th: ['เปิด Inventory / Products แล้วกด + New', 'กรอกชื่อ หน่วยนับ ราคา และต้นทุน รหัสจะสร้างจากหมวดหมู่ (ดูหัวข้อถัดไป)', 'กด Save คลิกสินค้าเพื่อดู QR code'],
        },
      },
      {
        title: { en: 'Item Code & Categories', th: 'รหัสสินค้าและหมวดหมู่' },
        body: {
          en: 'Item Code & Categories sets up the category and sub-category codes. Product codes are built from these codes, so each product code shows its group. Set the codes once before you create products.',
          th: 'Item Code & Categories ใช้ตั้งค่ารหัสหมวดหมู่และหมวดหมู่ย่อย รหัสสินค้าจะสร้างจากรหัสเหล่านี้ ทำให้รู้กลุ่มของสินค้าจากรหัส ควรตั้งค่าก่อนเพิ่มสินค้า',
        },
        steps: {
          en: ['Open Item Code & Categories.', 'Add a category with a short code (for example EL = Electronics).', 'Add sub-categories the same way, then save.'],
          th: ['เปิด Item Code & Categories', 'เพิ่มหมวดหมู่พร้อมรหัสสั้น ๆ (เช่น EL = Electronics)', 'เพิ่มหมวดหมู่ย่อยในลักษณะเดียวกัน แล้วบันทึก'],
        },
      },
      {
        title: { en: 'Stock Issue / Receive', th: 'การรับ-จ่ายสินค้า (Stock Issue / Receive)' },
        body: {
          en: 'Use Stock Issue/Receive to record goods coming into the store (receive) or leaving it (issue). The stock on hand of each product changes when you save the entry.',
          th: 'ใช้ Stock Issue/Receive บันทึกสินค้าที่เข้าคลัง (รับ) หรือออกจากคลัง (จ่าย) เมื่อบันทึกรายการ ยอดคงเหลือของสินค้าแต่ละรายการจะเปลี่ยนตาม',
        },
        steps: {
          en: ['Open Stock Issue/Receive and choose Receive or Issue.', 'Select the product and enter the quantity and date.', 'Click Save and check the stock on the product list.'],
          th: ['เปิด Stock Issue/Receive แล้วเลือก Receive (รับ) หรือ Issue (จ่าย)', 'เลือกสินค้า กรอกจำนวนและวันที่', 'กด Save แล้วตรวจสอบยอดในรายการสินค้า'],
        },
      },
      {
        title: { en: 'Inventory Reports', th: 'รายงานสินค้าคงคลัง' },
        body: {
          en: 'Inventory Reports show stock on hand and stock movements, so you can see which items are low or moving.',
          th: 'Inventory Reports แสดงยอดคงเหลือและการเคลื่อนไหวของสินค้า ช่วยให้เห็นว่าสินค้าใดเหลือน้อยหรือเคลื่อนไหวมาก',
        },
        steps: {
          en: ['Open Inventory Reports.', 'Check the stock on hand and the movements for the period you need.'],
          th: ['เปิด Inventory Reports', 'ตรวจสอบยอดคงเหลือและการเคลื่อนไหวในช่วงเวลาที่ต้องการ'],
        },
      },
    ],
  },
  {
    title: { en: '4. Purchase', th: '4. การจัดซื้อ' },
    topics: [
      {
        title: { en: 'Purchase Order', th: 'ใบสั่งซื้อ (Purchase Order)' },
        body: {
          en: 'A purchase order is a request to a vendor to supply goods. Choose a vendor, add the items with quantity and price, and check the totals. Print the order to send to the vendor. If enabled in Company Settings, the signature or seal is printed on the order.',
          th: 'ใบสั่งซื้อคือเอกสารที่แจ้งผู้ขายให้จัดส่งสินค้า เลือกผู้ขาย เพิ่มรายการพร้อมจำนวนและราคา แล้วตรวจสอบยอดรวม พิมพ์ใบสั่งซื้อเพื่อส่งให้ผู้ขาย หากเปิดใช้งานใน Company Settings ลายเซ็นหรือตราจะพิมพ์บนใบสั่งซื้อด้วย',
        },
        steps: {
          en: ['Open Purchase Order and click + New.', 'Choose the vendor, date and items.', 'Check the totals, then click Save.', 'Click Print to send the document.'],
          th: ['เปิด Purchase Order แล้วกด + New', 'เลือกผู้ขาย วันที่ และรายการสินค้า', 'ตรวจสอบยอดรวม แล้วกด Save', 'กด Print เพื่อพิมพ์เอกสาร'],
        },
      },
      {
        title: { en: 'Account Payables', th: 'เจ้าหนี้การค้า (Account Payables)' },
        body: {
          en: 'Account Payables lists the amounts you owe vendors, so you can see which bills are unpaid and when they are due.',
          th: 'Account Payables แสดงยอดที่ต้องจ่ายให้ผู้ขาย ช่วยให้เห็นว่าบิลใดยังไม่ได้ชำระและถึงกำหนดเมื่อใด',
        },
        steps: {
          en: ['Open Account Payables.', 'Check the unpaid amounts and due dates.'],
          th: ['เปิด Account Payables', 'ตรวจสอบยอดค้างจ่ายและวันครบกำหนด'],
        },
      },
    ],
  },
  {
    title: { en: '5. Payroll', th: '5. เงินเดือน (Payroll)' },
    topics: [
      {
        title: { en: 'Employees and payroll settings', th: 'รายชื่อพนักงานและการตั้งค่าเงินเดือน' },
        body: {
          en: 'Employees are kept in the Employees tab of Payroll. Each employee has a code, pay type (monthly or daily), pay rate, social security option, spouse, children and parents for tax deductions, and yearly deductions. Payroll Settings holds the tax and social security rates used in every calculation.',
          th: 'รายชื่อพนักงานเก็บในแท็บ รายชื่อพนักงาน ของหน้า Payroll แต่ละคนมีรหัส ประเภทการจ่าย (รายเดือนหรือรายวัน) อัตราค่าจ้าง การหักประกันสังคม คู่สมรส บุตร บิดามารดา และค่าลดหย่อนอื่นต่อปี การตั้งค่า Payroll Settings เก็บอัตราภาษีและประกันสังคมที่ใช้ในการคำนวณทุกครั้ง',
        },
        steps: {
          en: ['Open Payroll and choose the Employees tab.', 'Click + Add employee, fill in the details, then Save.', 'Check Payroll Settings if the tax or social security rates have changed.'],
          th: ['เปิด Payroll แล้วเลือกแท็บ รายชื่อพนักงาน', 'กด + เพิ่มพนักงาน กรอกรายละเอียด แล้ว Save', 'ตรวจสอบ Payroll Settings หากอัตราภาษีหรือประกันสังคมเปลี่ยน'],
        },
      },
      {
        title: { en: 'Monthly payroll calculation', th: 'การคำนวณเงินเดือนรายเดือน' },
        body: {
          en: 'In the monthly tab, choose the month to pay. Click "ดึงพนักงานเข้าเดือนนี้" to add active employees for that month. The program calculates gross pay, social security, withholding tax and net pay for each row. Enter days (daily pay), other income (overtime, bonus) or other deductions in the row, then the row recalculates. Use "คำนวณใหม่" to recalculate all unpaid rows after a rate or employee change.',
          th: 'ในแท็บคำนวณเงินเดือนรายเดือน ให้เลือกเดือนที่จ่าย กด "ดึงพนักงานเข้าเดือนนี้" เพื่อเพิ่มพนักงานที่ทำงานอยู่เข้าเดือนนั้น โปรแกรมจะคำนวณเงินได้รวม ประกันสังคม ภาษีหัก ณ ที่จ่าย และสุทธิของแต่ละแถว กรอกจำนวนวัน (กรณีรายวัน) รายได้อื่น (OT โบนัส) หรือรายการหักอื่นในแถวนั้น แถวจะคำนวณใหม่อัตโนมัติ ใช้ "คำนวณใหม่" เพื่อคำนวณทุกแถวที่ยังไม่จ่ายใหม่หลังเปลี่ยนอัตราหรือข้อมูลพนักงาน',
        },
        steps: {
          en: ['Open Payroll, Monthly tab, and choose the month.', 'Click "ดึงพนักงานเข้าเดือนนี้".', 'Check each row. Enter days, other income or other deductions where needed.', 'Tick the employees to pay, click "จ่ายเงินเดือน", choose the pay date and account, then Confirm.', 'The entry is staged in Virtual Journals as PAY-<month>. Check it and post it from Virtual Journals.'],
          th: ['เปิด Payroll แท็บคำนวณเงินเดือนรายเดือน แล้วเลือกเดือน', 'กด "ดึงพนักงานเข้าเดือนนี้"', 'ตรวจแต่ละแถว กรอกจำนวนวัน รายได้อื่น หรือรายการหักอื่นตามต้องการ', 'ติ๊กพนักงานที่จะจ่าย กด "จ่ายเงินเดือน" เลือกวันที่จ่ายและบัญชี แล้วยืนยัน', 'รายการจะไปที่ Virtual Journals เลขที่ PAY-<เดือน> ตรวจแล้วลงบัญชีจาก Virtual Journals'],
        },
        tips: {
          en: ['A paid row is locked and cannot be edited. A month can be paid in several batches, but an employee code can be paid only once per month.', 'Withholding tax of paid rows is recorded in Tax > หัก ณ ที่จ่ายทันที.'],
          th: ['แถวที่จ่ายแล้วจะถูกล็อกแก้ไขไม่ได้ เดือนเดียวจ่ายได้หลายรอบ แต่รหัสพนักงานหนึ่งคนจ่ายได้เพียงครั้งเดียวต่อเดือน', 'ภาษีหัก ณ ที่จ่ายของแถวที่จ่ายแล้วจะบันทึกไว้ที่ Tax > หัก ณ ที่จ่ายทันที'],
        },
      },
      {
        title: { en: 'Reset a row or the whole month', th: 'Reset รายแถว และ Reset ทั้งเดือน' },
        body: {
          en: 'Reset in a row removes only that employee from the month. It works only for unpaid rows, because a paid row shares its VJ with other employees in the same batch. Reset เดือนนี้ at the top removes every employee for the selected month, their withholding tax lines, and their unposted payroll VJs. If a payroll entry has been posted to Journals, Reset is refused until that entry is reversed. Once it is reversed, Reset removes the original and its reversal together, so the pair nets to zero.',
          th: 'Reset ในแถว จะลบเฉพาะพนักงานคนนั้นออกจากเดือนนี้ ใช้ได้เฉพาะแถวที่ยังไม่จ่าย เพราะแถวที่จ่ายแล้วใช้ VJ ร่วมกับพนักงานคนอื่นในรอบเดียวกัน Reset เดือนนี้ที่ด้านบนจะลบพนักงานทุกคนของเดือนที่เลือก ภาษีหัก ณ ที่จ่ายของเดือนนั้น และ VJ เงินเดือนที่ยังไม่โพสต์ หากรายการเงินเดือนถูกโพสต์ลง Journals แล้ว จะ Reset ไม่ได้จนกว่าจะกลับรายการ เมื่อกลับรายการแล้ว Reset จะลบรายการเดิมพร้อมรายการกลับรายการ ทำให้ยอดสุทธิเป็นศูนย์',
        },
        steps: {
          en: ['To remove one unpaid employee, click Reset in that row and confirm.', 'To clear the whole month, click "Reset เดือนนี้" at the top and confirm.', 'If Reset says a posted entry must be reversed, open Journals, select the entry and click Reverse Entry, then Confirm. Then try Reset again.'],
          th: ['หากต้องการลบพนักงานที่ยังไม่จ่ายหนึ่งคน กด Reset ในแถวนั้นแล้วยืนยัน', 'หากต้องการล้างทั้งเดือน กด "Reset เดือนนี้" ด้านบนแล้วยืนยัน', 'หาก Reset แจ้งว่าต้องกลับรายการที่โพสต์แล้วก่อน ให้เปิด Journals เลือกรายการ กด Reverse Entry แล้ว Confirm จากนั้นลอง Reset อีกครั้ง'],
        },
        tips: {
          en: ['Reset removes records from the payroll list. It does not replace the accounting entries, so check Journals and Virtual Journals after a reset.'],
          th: ['Reset ลบข้อมูลออกจากรายการเงินเดือนเท่านั้น ไม่ได้แทนที่รายการบัญชี ดังนั้นควรตรวจ Journals และ Virtual Journals หลัง Reset ทุกครั้ง'],
        },
      },
    ],
  },
  {
    title: { en: '6. Sales workflow', th: '6. ขั้นตอนการขาย' },
    topics: [
      {
        title: { en: 'Overview of the sales flow', th: 'ภาพรวมขั้นตอนการขาย' },
        body: {
          en: 'The normal order is Quotation, then Invoice, then Receipt. Each step can be created from the previous one with a Convert button, so you do not type the details again. When the invoice or receipt is ready, Post to JV sends its accounting entry to Virtual Journals.',
          th: 'ลำดับปกติคือ ใบเสนอราคา แล้วใบแจ้งหนี้ แล้วใบเสร็จรับเงิน แต่ละขั้นสร้างจากขั้นก่อนหน้าได้ด้วยปุ่ม Convert จึงไม่ต้องพิมพ์ข้อมูลซ้ำ เมื่อใบแจ้งหนี้หรือใบเสร็จพร้อมแล้ว ปุ่ม Post to JV จะส่งรายการบัญชีไปยัง Virtual Journals',
        },
        img: 'sales-flow.svg',
      },
      {
        title: { en: 'Quotations', th: 'ใบเสนอราคา (Quotations)' },
        body: {
          en: 'A quotation is a price offer for a customer. Enter the customer, date, valid-until date, items, discount and VAT setting. When the customer accepts, click Convert to Invoice. The quotation then shows the invoice number, and it cannot be converted twice. If you made a mistake, use Revert to remove the invoice and allow conversion again (only if the invoice is unpaid).',
          th: 'ใบเสนอราคาคือการเสนอราคาให้ลูกค้า กรอกลูกค้า วันที่ วันที่หมดอายุ รายการสินค้า ส่วนลด และการตั้งค่า VAT เมื่อลูกค้าตกลง ให้กด Convert to Invoice ใบเสนอราคาจะแสดงเลขที่ใบแจ้งหนี้ และแปลงซ้ำไม่ได้ หากทำผิด ใช้ Revert เพื่อลบใบแจ้งหนี้และแปลงใหม่ได้ (ทำได้เฉพาะใบแจ้งหนี้ที่ยังไม่ชำระ)',
        },
        steps: {
          en: ['Open Quotations and click + New.', 'Choose the customer, enter the items, discount and VAT.', 'Click Save. When the customer agrees, click Convert to Invoice.', 'Print the quotation with the Print button if needed.'],
          th: ['เปิด Quotations แล้วกด + New', 'เลือกลูกค้า กรอกรายการสินค้า ส่วนลด และ VAT', 'กด Save เมื่อลูกค้าตกลง ให้กด Convert to Invoice', 'หากต้องการ กด Print เพื่อพิมพ์ใบเสนอราคา'],
        },
      },
      {
        title: { en: 'Sales Orders and Delivery Notes', th: 'ใบสั่งขาย และใบส่งของ' },
        body: {
          en: 'A Sales Order records a confirmed order from a customer, with the expected delivery date. A Delivery Note records the goods sent to the customer. You can create a delivery note from a sales order and print it for the customer to sign.',
          th: 'ใบสั่งขายบันทึกคำสั่งซื้อที่ลูกค้ายืนยันแล้ว พร้อมวันที่คาดว่าจะส่ง ใบส่งของบันทึกสินค้าที่ส่งให้ลูกค้า สามารถสร้างใบส่งของจากใบสั่งขายและพิมพ์ให้ลูกค้าเซ็นรับได้',
        },
        steps: {
          en: ['Open Sales Orders and click + New. Enter the customer and items, then Save.', 'Open Delivery Notes, create a delivery note for the order, then print it.'],
          th: ['เปิด Sales Orders แล้วกด + New กรอกลูกค้าและรายการสินค้า แล้ว Save', 'เปิด Delivery Notes สร้างใบส่งของจากใบสั่งขาย แล้วพิมพ์'],
        },
      },
      {
        title: { en: 'Invoices', th: 'ใบแจ้งหนี้ (Invoices)' },
        body: {
          en: 'An invoice is the bill for the customer. Totals, VAT and discounts are calculated automatically. Print it, or send it by email if the email settings are set. Use Convert to Receipt to receive the payment. Post to JV sends the sales entry (Dr Accounts Receivable, Cr Sales and output VAT) to Virtual Journals. After posting, the button shows "Posted to JV" with the entry number.',
          th: 'ใบแจ้งหนี้คือบิลที่ออกให้ลูกค้า ยอดรวม VAT และส่วนลดจะคำนวณให้อัตโนมัติ พิมพ์ได้ หรือส่งทางอีเมลหากตั้งค่าอีเมลไว้แล้ว ใช้ Convert to Receipt เพื่อรับชำระ Post to JV จะส่งรายการขาย (เดบิตลูกหนี้การค้า เครดิตขายและภาษีขาย) ไปยัง Virtual Journals หลังส่งแล้วปุ่มจะแสดง "Posted to JV" พร้อมเลขที่รายการ',
        },
        steps: {
          en: ['Open Invoices and click + New, or convert from a quotation.', 'Check the customer, items, VAT and discount. Click Save.', 'Click Post to JV, check the lines in the window, then click Post to JV to stage the entry.', 'Click Print to send the invoice to the customer.'],
          th: ['เปิด Invoices แล้วกด + New หรือแปลงจากใบเสนอราคา', 'ตรวจสอบลูกค้า รายการ VAT และส่วนลด แล้วกด Save', 'กด Post to JV ตรวจรายการในหน้าต่าง แล้วกด Post to JV เพื่อส่งเข้า Virtual Journals', 'กด Print เพื่อพิมพ์ใบแจ้งหนี้ให้ลูกค้า'],
        },
        tips: {
          en: ['An invoice that is already converted to a receipt cannot be deleted. Use Reset first to cancel the receipt.', 'Check the Post to JV lines before you confirm. Once posted, change the entry by reversing it.'],
          th: ['ใบแจ้งหนี้ที่แปลงเป็นใบเสร็จแล้วจะลบไม่ได้ ให้ใช้ Reset เพื่อยกเลิกใบเสร็จก่อน', 'ตรวจรายการ Post to JV ก่อนยืนยัน เมื่อลงแล้วให้แก้ไขโดยการ Reverse'],
        },
      },
      {
        title: { en: 'Receipts', th: 'ใบเสร็จรับเงิน (Receipts)' },
        body: {
          en: 'A receipt records payment for an invoice. Click Convert to Receipt on the invoice, then enter the payment date, method (cash, transfer and so on), the amount received and any deduction (for example withholding tax). Saving the receipt marks the invoice as paid. Post to JV sends the payment entry (Dr Cash or Bank, Cr Accounts Receivable) to Virtual Journals.',
          th: 'ใบเสร็จรับเงินบันทึกการรับชำระของใบแจ้งหนี้ กด Convert to Receipt ที่ใบแจ้งหนี้ แล้วกรอกวันที่รับชำระ วิธีชำระ (เงินสด โอน ฯลฯ) จำนวนเงินที่รับ และรายการหัก (เช่น ภาษีหัก ณ ที่จ่าย) เมื่อบันทึกใบเสร็จ ใบแจ้งหนี้จะเป็นชำระแล้ว Post to JV จะส่งรายการรับชำระ (เดบิตเงินสดหรือธนาคาร เครดิตลูกหนี้การค้า) ไปยัง Virtual Journals',
        },
        steps: {
          en: ['On the invoice, click Convert to Receipt.', 'Enter the date, method, amount and deductions, then Save.', 'To edit a receipt later, open Receipts and click Edit.'],
          th: ['ที่ใบแจ้งหนี้ กด Convert to Receipt', 'กรอกวันที่ วิธีชำระ จำนวนเงิน และรายการหัก แล้ว Save', 'หากต้องการแก้ไขใบเสร็จภายหลัง ให้เปิด Receipts แล้วกด Edit'],
        },
        tips: {
          en: ['Deleting a receipt sets its invoice back to unpaid. Use Reset on the invoice for the same effect.'],
          th: ['การลบใบเสร็จจะทำให้ใบแจ้งหนี้กลับเป็นยังไม่ชำระ ใช้ Reset ที่ใบแจ้งหนี้จะได้ผลเหมือนกัน'],
        },
      },
      {
        title: { en: 'Credit/Debit Notes', th: 'ใบลดหนี้/ใบเพิ่มหนี้ (Credit/Debit Notes)' },
        body: {
          en: 'A credit note reduces what a customer owes (for example returned goods or a price correction). A debit note increases it. Select the note type, the original invoice, the items and the amount. Print the note for the customer.',
          th: 'ใบลดหนี้ใช้ลดยอดที่ลูกค้าต้องจ่าย (เช่น สินค้าคืนหรือแก้ไขราคา) ใบเพิ่มหนี้ใช้เพิ่มยอดดังกล่าว เลือกประเภทใบ ใบแจ้งหนี้เดิม รายการสินค้า และจำนวนเงิน แล้วพิมพ์ให้ลูกค้า',
        },
        steps: {
          en: ['Open Credit/Debit Notes and click + New.', 'Choose Credit or Debit, select the invoice, enter the items and amount.', 'Click Save, then Print.'],
          th: ['เปิด Credit/Debit Notes แล้วกด + New', 'เลือก Credit (ลดหนี้) หรือ Debit (เพิ่มหนี้) เลือกใบแจ้งหนี้ กรอกรายการและจำนวนเงิน', 'กด Save แล้ว Print'],
        },
      },
      {
        title: { en: 'Sales Receivables, Sales History and Sales Report', th: 'ลูกหนี้การค้า ประวัติการขาย และรายงานการขาย' },
        body: {
          en: 'Sales Receivables shows customers who still owe money. Sales History lists past sales documents. Sales Report totals sales for a period so you can compare months or customers.',
          th: 'Sales Receivables แสดงลูกค้าที่ยังค้างชำระ Sales History แสดงรายการเอกสารขายที่ผ่านมา Sales Report สรุปยอดขายในช่วงเวลาที่เลือก ช่วยเปรียบเทียบรายเดือนหรือรายลูกค้าได้',
        },
        steps: {
          en: ['Open the page you need from the Sales group.', 'Choose the period, then read the totals.'],
          th: ['เปิดหน้าที่ต้องการจากกลุ่ม Sales', 'เลือกช่วงเวลา แล้วอ่านยอดรวม'],
        },
      },
    ],
  },
  {
    title: { en: '7. Journals and financial statements', th: '7. สมุดรายวันและงบการเงิน' },
    topics: [
      {
        title: { en: 'How accounting entries are made', th: 'การสร้างรายการบัญชี' },
        body: {
          en: 'Sales and receipts create accounting entries. The entry does not reach the Journals immediately. It first goes to Virtual Journals, where you check it. Then you post it to Journals. A posted entry cannot be edited. If it was wrong, reverse it.',
          th: 'รายการขายและรับชำระจะสร้างรายการบัญชี รายการจะยังไม่เข้า Journals ทันที แต่จะไปที่ Virtual Journals ก่อนเพื่อให้ตรวจสอบ เมื่อตรวจแล้วจึงลงสู่ Journals รายการที่ลงแล้วแก้ไขไม่ได้ หากผิดให้ใช้การ Reverse',
        },
        img: 'journal-flow.svg',
      },
      {
        title: { en: 'Virtual Journals', th: 'สมุดรายวันรอลงบัญชี (Virtual Journals)' },
        body: {
          en: 'Virtual Journals holds entries waiting to be posted. Check the date, description and the debit and credit lines. Debits must equal credits. Select one or more entries and click Post to move them to Journals. Delete removes an entry that has not been posted yet.',
          th: 'Virtual Journals เก็บรายการที่รอการลงบัญชี ตรวจสอบวันที่ คำอธิบาย และบรรทัดเดบิตเครดิต ยอดเดบิตต้องเท่ากับเครดิต เลือกรายการหนึ่งหรือหลายรายการแล้วกด Post เพื่อย้ายไป Journals ปุ่ม Delete ใช้ลบรายการที่ยังไม่ได้ลงบัญชี',
        },
        steps: {
          en: ['Open Virtual Journals.', 'Click an entry to check its lines.', 'Tick the entries to post and click Post.'],
          th: ['เปิด Virtual Journals', 'คลิกรายการเพื่อตรวจสอบบรรทัด', 'ติ๊กรายการที่ต้องการลง แล้วกด Post'],
        },
      },
      {
        title: { en: 'Journals and Reverse Entry', th: 'สมุดรายวัน (Journals) และการ Reverse' },
        body: {
          en: 'Journals lists posted entries. To cancel a posted entry, select it, then click Reverse Entry. The program shows the opposite entry (debits become credits and the reverse). Confirm to post it as a new entry. The original entry stays in the list, and it is marked as reversed so it cannot be reversed twice. Use the date filter to show one period.',
          th: 'Journals แสดงรายการที่ลงบัญชีแล้ว หากต้องการยกเลิกรายการที่ลงแล้ว ให้เลือกรายการแล้วกด Reverse Entry โปรแกรมจะแสดงรายการกลับด้าน (เดบิตกลายเป็นเครดิตและกลับกัน) กดยืนยันเพื่อลงเป็นรายการใหม่ รายการเดิมยังอยู่ในรายการ และจะถูกทำเครื่องหมายว่าถูก Reverse แล้ว จึงไม่สามารถ Reverse ซ้ำได้ ใช้ตัวกรองวันที่เพื่อดูเฉพาะช่วงเวลา',
        },
        steps: {
          en: ['Open Journals and tick the posted entry you want to cancel.', 'Click Reverse Entry, check the opposite lines, then Confirm.'],
          th: ['เปิด Journals แล้วติ๊กรายการที่ลงแล้วที่ต้องการยกเลิก', 'กด Reverse Entry ตรวจรายการกลับด้าน แล้วกด Confirm'],
        },
      },
      {
        title: { en: 'AI OCR Journal', th: 'AI OCR Journal' },
        body: {
          en: 'AI OCR Journal reads a receipt or bill image and fills in a draft journal entry for you. Check every field against the original document before you post, because the reading can be wrong. The draft goes to Virtual Journals like any other entry.',
          th: 'AI OCR Journal อ่านรูปใบเสร็จหรือบิลแล้วกรอกร่างรายการบัญชีให้อัตโนมัติ ต้องตรวจสอบทุกช่องกับเอกสารต้นฉบับก่อนลงบัญชี เพราะการอ่านอาจผิดพลาดได้ ร่างรายการจะไปที่ Virtual Journals เหมือนรายการอื่น',
        },
        steps: {
          en: ['Open AI OCR Journal and upload the image.', 'Check the date, amounts and accounts in the draft.', 'Send it to Virtual Journals and post it from there.'],
          th: ['เปิด AI OCR Journal แล้วอัปโหลดรูปภาพ', 'ตรวจวันที่ จำนวนเงิน และบัญชีในร่างรายการ', 'ส่งเข้า Virtual Journals แล้วลงบัญชีจากที่นั่น'],
        },
      },
      {
        title: { en: 'Financial statements', th: 'งบการเงิน' },
        body: {
          en: 'Trial Balance, Cash Flow, Profit & Loss and Balance Sheet are built from the posted Journals only. Entries still in Virtual Journals are not included, so post them first. Choose a period (month, quarter, year or custom range) and read the report. Use Export to save it as PDF.',
          th: 'งบทดลอง งบกระแสเงินสด กำไรขาดทุน และงบดุล สร้างจาก Journals ที่ลงบัญชีแล้วเท่านั้น รายการที่ยังค้างใน Virtual Journals จะไม่รวม จึงควรลงบัญชีให้ครบก่อน เลือกช่วงเวลา (เดือน ไตรมาส ปี หรือกำหนดเอง) แล้วอ่านรายงาน สามารถส่งออกเป็น PDF ได้',
        },
        steps: {
          en: ['Open the statement from the Financial Statements group.', 'Choose the period from the dropdown.', 'Check the totals. Click Export to save a PDF.'],
          th: ['เปิดงบจากกลุ่ม Financial Statements', 'เลือกช่วงเวลาจากรายการ', 'ตรวจสอบยอดรวม แล้วกด Export เพื่อบันทึกเป็น PDF'],
        },
      },
    ],
  },
  {
    title: { en: '8. Tips and troubleshooting', th: '8. เคล็ดลับและการแก้ปัญหา' },
    topics: [
      {
        title: { en: 'A menu item is missing', th: 'ไม่เห็นเมนูบางรายการ' },
        body: {
          en: 'Your role does not give you the View right for that module, so the menu hides it. Ask an Admin to check your rights in User Management.',
          th: 'สิทธิ์ของคุณไม่รวมการดู (View) ของโมดูลนั้น เมนูจึงซ่อนไว้ ให้ติดต่อ Admin เพื่อตรวจสิทธิ์ใน User Management',
        },
      },
      {
        title: { en: 'A button is missing or grey', th: 'ปุ่มหายหรือเป็นสีจาง' },
        body: {
          en: 'The action is not allowed for your role. For example, Staff users do not have Delete by default. Also, some actions are blocked by the data: a paid invoice cannot be deleted, and an account used in journals cannot be deleted.',
          th: 'การกระทำนั้นไม่ได้รับอนุญาตสำหรับบทบาทของคุณ เช่น Staff ไม่มีสิทธิ์ลบตามค่าเริ่มต้น นอกจากนี้ข้อมูลบางอย่างก็ทำให้ทำรายการไม่ได้ เช่น ใบแจ้งหนี้ที่ชำระแล้วลบไม่ได้ และบัญชีที่ถูกใช้ในรายการบัญชีลบไม่ได้',
        },
      },
      {
        title: { en: 'Names and notes stay in the language you typed', th: 'ชื่อและหมายเหตุคงภาษาที่พิมพ์' },
        body: {
          en: 'Labels and buttons follow the language bar. Names, notes and descriptions that you typed stay as you entered them.',
          th: 'ป้ายชื่อและปุ่มจะเปลี่ยนตามปุ่มเปลี่ยนภาษา ส่วนชื่อ หมายเหตุ และคำอธิบายที่คุณพิมพ์เองจะคงไว้ตามที่กรอก',
        },
      },
      {
        title: { en: 'Back up your data', th: 'การสำรองข้อมูล' },
        body: {
          en: 'All data is kept in the database file data/easyflow.db, and media files (PDF documents and OCR photos) are kept in the data/media folder (sub-folders documents and ocr-images). Copy these files regularly to a safe place. See the README for where the files are stored.',
          th: 'ข้อมูลทั้งหมดเก็บในไฟล์ฐานข้อมูล data/easyflow.db และไฟล์สื่อ (เอกสาร PDF และรูป OCR) เก็บในโฟลเดอร์ data/media (โฟลเดอร์ย่อย documents และ ocr-images) ควรคัดลอกไฟล์เหล่านี้ไปเก็บไว้ในที่ปลอดภัยเป็นประจำ ดูตำแหน่งไฟล์ได้ในไฟล์ README',
        },
      },
    ],
  },
];

const ImageBlock = ({ src, lang }) => (
  <figure style={{ margin: '12px 0', textAlign: 'center' }}>
    <img
      src={`/manual/${src}`}
      alt={lang === 'th' ? 'ภาพประกอบ' : 'Illustration'}
      style={{ maxWidth: '100%', border: '1px solid #e2e8f0', borderRadius: 8 }}
    />
  </figure>
);

export default function UserManual() {
  const { lang } = useI18n();
  const pick = (obj) => (lang === 'th' ? obj.th : obj.en);
  const L = lang === 'th' ? 'th' : 'en';
  const contentRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  // Saves the manual (in the current language) as a PDF file.
  const printPdf = async () => {
    if (!contentRef.current || exporting) return;
    setExporting(true);
    try {
      await html2pdf()
        .set({
          margin: 10,
          filename: `easy-flow-user-manual-${L}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'] },
        })
        .from(contentRef.current)
        .save();
    } catch (err) {
      window.alert(lang === 'th' ? `สร้าง PDF ไม่สำเร็จ: ${err.message}` : `Could not create the PDF: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page">
      <div style={{ maxWidth: 960, display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
        <button className="btn btn-primary" onClick={printPdf} disabled={exporting}>
          {exporting
            ? (lang === 'th' ? 'กำลังสร้าง PDF...' : 'Creating PDF...')
            : (lang === 'th' ? 'พิมพ์ PDF' : 'Print PDF')}
        </button>
      </div>
      <div ref={contentRef} className="card" style={{ maxWidth: 960, lineHeight: 1.7 }}>
        <h2 style={{ marginTop: 0 }}>{lang === 'th' ? 'คู่มือการใช้งาน Easy-Flow' : 'Easy-Flow User Manual'}</h2>
        <p style={{ color: '#64748b' }}>
          {lang === 'th'
            ? 'คู่มือนี้อธิบายการใช้งานแต่ละส่วนของโปรแกรม แต่ละหัวข้อมีคำอธิบาย ขั้นตอน และเคล็ดลับ เลือกภาษาได้จากปุ่มที่ด้านบนของเมนู'
            : 'This manual explains each part of the program. Every topic has a description, steps and tips. Choose the language with the button at the top of the menu.'}
        </p>
        {SECTIONS.map((sec) => (
          <section key={sec.title.en} style={{ marginTop: 24 }}>
            <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: 4 }}>{pick(sec.title)}</h3>
            {sec.topics.map((tp) => (
              <div key={tp.title.en} style={{ marginTop: 14 }}>
                <h4 style={{ marginBottom: 4 }}>{pick(tp.title)}</h4>
                <p style={{ margin: '4px 0' }}>{pick(tp.body)}</p>
                {tp.img && <ImageBlock src={tp.img} lang={L} />}
                {tp.steps && (
                  <>
                    <strong>{lang === 'th' ? 'ขั้นตอน' : 'Steps'}</strong>
                    <ol style={{ marginTop: 4 }}>
                      {pick(tp.steps).map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                  </>
                )}
                {tp.tips && (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, padding: '6px 10px', margin: '6px 0' }}>
                    <strong>{lang === 'th' ? 'เคล็ดลับ: ' : 'Tip: '}</strong>
                    {pick(tp.tips).join(' ')}
                  </div>
                )}
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
