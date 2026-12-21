import { LanguageCode, ModuleKey } from '../types/erp';

const LABELS: Record<string, { en: string; bn: string }> = {
  dashboard: { en: 'Owner Dashboard', bn: 'মালিক ড্যাশবোর্ড' },
  buyers: { en: 'Buyers', bn: 'বায়ার ব্যবস্থাপনা' },
  orders: { en: 'Orders & POs', bn: 'অর্ডার ও পিও' },
  production: { en: 'Production', bn: 'উৎপাদন ব্যবস্থাপনা' },
  inventory: { en: 'Inventory & Store', bn: 'ইনভেন্টরি ও স্টোর' },
  costing: { en: 'Auto Costing', bn: 'স্বয়ংক্রিয় কস্টিং' },
  fabric_booking: { en: 'Fabric Booking', bn: 'ফ্যাব্রিক বুকিং' },
  hr_payroll: { en: 'HR & Payroll', bn: 'এইচআর ও বেতন' },
  bank_payroll: { en: 'Bank Salary Payment', bn: 'ব্যাংক বেতন পরিশোধ' },
  employee_portal: { en: 'Self-Service Portal', bn: 'কর্মী সেলফ-সার্ভিস' },
  quality: { en: 'Quality Control', bn: 'কোয়ালিটি কন্ট্রোল' },
  purchase: { en: 'Purchase & Suppliers', bn: 'ক্রয় ও সাপ্লায়ার' },
  shipment: { en: 'Shipment & Export', bn: 'শিপমেন্ট ও রপ্তানি' },
  commercial_lc: { en: 'Commercial & LC', bn: 'কমার্শিয়াল ও এলসি' },
  accounts: { en: 'Accounts & Finance', bn: 'হিসাব ও অর্থায়ন' },
  maintenance: { en: 'Maintenance & Compliance', bn: 'মেইনটেন্যান্স ও কমপ্লায়েন্স' },
  factory_ops: { en: 'Subcontract & Assets', bn: 'সাব-কন্ট্রাক্ট ও সম্পদ' },
  reports: { en: 'Reports & Analytics', bn: 'রিপোর্ট ও বিশ্লেষণ' },
  settings: { en: 'Settings & RBAC', bn: 'সেটিংস ও পারমিশন' },

  // Navigation groups
  group_core: { en: 'Operations', bn: 'পরিচালনা' },
  group_merchandising: { en: 'Merchandising', bn: 'মার্চেন্ডাইজিং' },
  group_factory: { en: 'Factory Floor', bn: 'ফ্যাক্টরি ফ্লোর' },
  group_admin: { en: 'Finance & Admin', bn: 'অর্থ ও প্রশাসন' },

  // Common actions
  search_placeholder: { en: 'Search orders, buyers, styles...', bn: 'অর্ডার, বায়ার, স্টাইল খুঁজুন...' },
  add_new: { en: 'Add New', bn: 'নতুন যোগ করুন' },
  save: { en: 'Save', bn: 'সংরক্ষণ করুন' },
  cancel: { en: 'Cancel', bn: 'বাতিল' },
  export_csv: { en: 'Export CSV', bn: 'CSV ডাউনলোড' },
  print_sheet: { en: 'Print', bn: 'প্রিন্ট করুন' },
  sign_out: { en: 'Sign Out', bn: 'সাইন আউট' },
  all_factories: { en: 'All Units', bn: 'সকল ইউনিট' },
  demo_mode: { en: 'Demo Workspace', bn: 'ডেমো ওয়ার্কস্পেস' },
  live_mode: { en: 'Live Firestore', bn: 'লাইভ ডেটাবেস' },

  // Dashboard KPIs
  total_buyers: { en: 'Total Buyers', bn: 'মোট বায়ার' },
  total_orders: { en: 'Total Orders', bn: 'মোট অর্ডার' },
  running_orders: { en: 'Running Orders', bn: 'চলমান অর্ডার' },
  completed_orders: { en: 'Completed Orders', bn: 'সম্পন্ন অর্ডার' },
  pending_orders: { en: 'Pending Orders', bn: 'অপেক্ষমাণ অর্ডার' },
  order_value: { en: 'Total Order Value', bn: 'মোট অর্ডার মূল্য' },
  daily_production: { en: 'Daily Production', bn: 'দৈনিক উৎপাদন' },
  employees_present: { en: 'Present / Total Staff', bn: 'উপস্থিত / মোট কর্মী' },
  salary_expense: { en: 'Monthly Payroll', bn: 'মাসিক বেতন ব্যয়' },
  paid_salary: { en: 'Paid Salary', bn: 'পরিশোধিত বেতন' },
  pending_salary: { en: 'Pending Salary', bn: 'বকেয়া বেতন' },
  failed_salary: { en: 'Failed Payments', bn: 'ব্যর্থ পেমেন্ট' },
  overtime_cost: { en: 'Total OT Cost', bn: 'মোট ওভারটাইম ব্যয়' },
  stock_value: { en: 'Material Stock Value', bn: 'কাঁচামালের স্টক মূল্য' },
  low_stock: { en: 'Low Stock Alerts', bn: 'স্বল্প স্টক সতর্কতা' },
  rejection_rate: { en: 'Quality Rejection Rate', bn: 'রিজেকশন হার' },
  total_sales: { en: 'Total Sales (Revenue)', bn: 'মোট বিক্রয় (আয়)' },
  total_expenses: { en: 'Total Expenses', bn: 'মোট ব্যয়' },
  buyer_receivables: { en: 'Buyer Receivables', bn: 'বায়ার বকেয়া' },
  supplier_payables: { en: 'Supplier Payables', bn: 'সাপ্লায়ার বকেয়া' },
  cash_bank_balance: { en: 'Cash & Bank Balance', bn: 'নগদ ও ব্যাংক স্থিতি' },
  estimated_profit: { en: 'Estimated Net Profit', bn: 'আনুমানিক নিট মুনাফা' },
  upcoming_shipments: { en: 'Upcoming Shipments', bn: 'আসন্ন শিপমেন্ট' },
  delayed_orders: { en: 'Delayed Orders', bn: 'বিলম্বিত অর্ডার' },
};

export function t(key: string, lang: LanguageCode): string {
  const entry = LABELS[key];
  if (!entry) return key;
  return entry[lang] || entry.en;
}

export const MODULE_TITLE = (key: ModuleKey, lang: LanguageCode): string => t(key, lang);
