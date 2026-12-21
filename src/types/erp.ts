export type CurrencyCode = 'BDT' | 'USD' | 'EUR' | 'GBP';
export type LanguageCode = 'en' | 'bn';

export type OrderStatus =
  | 'Inquiry'
  | 'Sampling'
  | 'Costing'
  | 'Approved'
  | 'Confirmed'
  | 'Material Booking'
  | 'Cutting'
  | 'Sewing'
  | 'Washing'
  | 'Finishing'
  | 'Packing'
  | 'Inspection'
  | 'Shipped'
  | 'Completed'
  | 'Cancelled';

export const ORDER_STATUSES: OrderStatus[] = [
  'Inquiry',
  'Sampling',
  'Costing',
  'Approved',
  'Confirmed',
  'Material Booking',
  'Cutting',
  'Sewing',
  'Washing',
  'Finishing',
  'Packing',
  'Inspection',
  'Shipped',
  'Completed',
  'Cancelled',
];

export type ProductCategory =
  | 'Denim Pants'
  | 'T-Shirt'
  | 'Gabardine Pants'
  | 'Chinos'
  | 'Woven Shirt'
  | 'Polo Shirt'
  | 'Panjabi'
  | 'Fleece Hoodie'
  | 'Other';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Denim Pants',
  'T-Shirt',
  'Gabardine Pants',
  'Chinos',
  'Woven Shirt',
  'Polo Shirt',
  'Panjabi',
  'Fleece Hoodie',
  'Other',
];

export type ProductionDepartment =
  | 'Cutting'
  | 'Sewing'
  | 'Washing'
  | 'Finishing'
  | 'Packing'
  | 'Quality';

export type FabricCategory =
  | 'Denim'
  | 'Gabardine'
  | 'Twill'
  | 'Single Jersey'
  | 'Rib'
  | 'Woven'
  | 'Fleece'
  | 'Pocketing'
  | 'Interlining';

export type AccessoryCategory =
  | 'Thread'
  | 'Button'
  | 'Zipper'
  | 'Rivet'
  | 'Main Label'
  | 'Size Label'
  | 'Care Label'
  | 'Hang Tag'
  | 'Elastic'
  | 'Drawstring'
  | 'Polybag'
  | 'Carton'
  | 'Sticker'
  | 'Tissue Paper'
  | 'Barcode Label';

export type UserRole =
  | 'Super Admin'
  | 'Factory Owner'
  | 'General Manager'
  | 'Merchandiser'
  | 'Production Manager'
  | 'Cutting Manager'
  | 'Sewing Manager'
  | 'Store Manager'
  | 'HR Manager'
  | 'Accounts Manager'
  | 'Quality Manager'
  | 'Commercial Officer'
  | 'Data Entry Operator';

export const ALL_USER_ROLES: UserRole[] = [
  'Super Admin',
  'Factory Owner',
  'General Manager',
  'Merchandiser',
  'Production Manager',
  'Cutting Manager',
  'Sewing Manager',
  'Store Manager',
  'HR Manager',
  'Accounts Manager',
  'Quality Manager',
  'Commercial Officer',
  'Data Entry Operator',
];

export type ModuleKey =
  | 'dashboard'
  | 'buyers'
  | 'orders'
  | 'production'
  | 'inventory'
  | 'costing'
  | 'fabric_booking'
  | 'hr_payroll'
  | 'bank_payroll'
  | 'employee_portal'
  | 'quality'
  | 'purchase'
  | 'shipment'
  | 'commercial_lc'
  | 'accounts'
  | 'maintenance'
  | 'factory_ops'
  | 'reports'
  | 'settings';

export interface ExchangeRates {
  BDT: number;
  USD: number;
  EUR: number;
  GBP: number;
}

export interface CompanyConfig {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  binNumber: string;
  defaultCurrency: CurrencyCode;
  language: LanguageCode;
  timezone: string;
  exchangeRates: ExchangeRates;
  overtimeMultiplier: number;
  workingDaysPerMonth: number;
  taxRatePercent: number;
  logoText: string;
  logoUrl?: string;
  dataMode: 'demo' | 'live';
  festivalBonusPercent?: number;
  attendanceBonusAmount?: number;
  ownerApprovalLimitBdt?: number;
  hrVerifyLimitBdt?: number;
  accountsVerifyLimitBdt?: number;
  mfaRequiredForApprovals?: boolean;
  defaultBankName?: string;
}

export interface FactoryUnit {
  id: string;
  name: string;
  location: string;
  capacityMonthly: number;
  linesCount: number;
  active: boolean;
}

export interface Buyer {
  id: string;
  factoryId: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  country: string;
  paymentTerms: string;
  currency: CurrencyCode;
  outstandingBalance: number;
  createdAt: string;
}

export interface Supplier {
  id: string;
  factoryId: string;
  name: string;
  category: string;
  contactPerson: string;
  email: string;
  phone: string;
  country: string;
  paymentTerms: string;
  outstandingBalance: number;
  rating: number;
  onTimeDeliveryPercent: number;
}

export interface OrderColorSizeRow {
  color: string;
  size: string;
  ratio: number;
  qty: number;
}

export interface OrderApprovals {
  sampleApproved: boolean;
  fabricApproved: boolean;
  accessoriesApproved: boolean;
}

export interface OrderTnaTask {
  id: string;
  milestone: string;
  owner: string;
  dueDate: string;
  completed: boolean;
}

export interface Order {
  id: string;
  factoryId: string;
  orderCode: string;
  buyerId: string;
  buyerName: string;
  poNumber: string;
  styleNumber: string;
  category: ProductCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  currency: CurrencyCode;
  totalValue: number;
  orderDate: string;
  shipmentDate: string;
  status: OrderStatus;
  paidAmount: number;
  shippedQty: number;
  imageUrl?: string;
  techPackName?: string;
  approvals: OrderApprovals;
  colorSizeMatrix: OrderColorSizeRow[];
  tnaTasks: OrderTnaTask[];
  createdAt: string;
}

export interface ProductionEntry {
  id: string;
  factoryId: string;
  orderId: string;
  orderCode: string;
  styleNumber: string;
  color: string;
  size: string;
  department: ProductionDepartment;
  lineName: string;
  shift: 'Day Shift' | 'Night Shift' | 'General';
  machineAllocation: number;
  date: string;
  targetQty: number;
  actualQty: number;
  rejectQty: number;
  alterQty: number;
  reworkQty: number;
  goodQty: number;
  efficiencyPercent: number;
  createdBy: string;
}

export interface InventoryItem {
  id: string;
  factoryId: string;
  itemCode: string;
  itemType: 'Fabric' | 'Accessories';
  category: FabricCategory | AccessoryCategory;
  name: string;
  supplierId: string;
  supplierName: string;
  composition?: string;
  color: string;
  gsmOrOz?: string;
  width?: string;
  rollNo?: string;
  batchNo?: string;
  lotNo?: string;
  unit: string;
  unitPrice: number;
  warehouseLocation: string;
  openingQty: number;
  availableQty: number;
  reservedQty: number;
  reorderLevel: number;
  orderAllocation?: string;
}

export type StockTxType =
  | 'OPENING'
  | 'GRN'
  | 'STOCK_IN'
  | 'ISSUE'
  | 'RETURN'
  | 'TRANSFER'
  | 'ADJUSTMENT';

export interface StockTransaction {
  id: string;
  factoryId: string;
  itemId: string;
  itemName: string;
  txType: StockTxType;
  quantity: number;
  unitPrice: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string;
  orderCode?: string;
  note: string;
  date: string;
  createdBy: string;
}

export interface CostingSheet {
  id: string;
  factoryId: string;
  styleNumber: string;
  orderCode?: string;
  category: ProductCategory;
  stage: 'Estimated' | 'Revised' | 'Quotation' | 'Actual';
  orderQty: number;
  currency: CurrencyCode;
  fabricConsumption: number;
  fabricPrice: number;
  fabricWastagePercent: number;
  accessoriesCost: number;
  cuttingCost: number;
  sewingCost: number;
  washingCost: number;
  printingCost: number;
  embroideryCost: number;
  finishingCost: number;
  packingCost: number;
  transportCost: number;
  overheadCost: number;
  subcontractCost: number;
  bankChargePercent: number;
  exportCharge: number;
  otherExpense: number;
  profitMarginPercent: number;
  date: string;
}

export interface FabricBooking {
  id: string;
  factoryId: string;
  bookingNo: string;
  orderId: string;
  orderCode: string;
  styleNumber: string;
  category: ProductCategory;
  fabricType: FabricCategory;
  fabricWidthInches: number;
  fabricUnit: 'yds' | 'mtr' | 'kg';
  orderQty: number;
  markerLength: number;
  piecesPerMarker: number;
  markerEfficiencyPercent: number;
  approvedConsumptionPerPc: number | null;
  allowanceAlreadyIncluded: boolean;
  shrinkagePercent: number;
  wastagePercent: number;
  existingStockQty: number;
  unitPrice: number;
  cadFileName?: string;
  colorRatioSummary: string;
  sizeRatioSummary: string;
  status: 'Draft' | 'Approved' | 'Booked';
  date: string;
}

export interface Employee {
  id: string;
  factoryId: string;
  empCode: string;
  name: string;
  phone: string;
  department: string;
  designation: string;
  joiningDate: string;
  status: 'Active' | 'On Leave' | 'Resigned';
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  transportAllowance: number;
  foodAllowance: number;
  paymentMethod: 'Bank' | 'bKash' | 'Cash';
  shift: 'Day Shift' | 'Night Shift' | 'General';
}

export interface AttendanceRecord {
  id: string;
  factoryId: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: string;
  date: string;
  status: 'Present' | 'Absent' | 'Late' | 'Leave' | 'Holiday';
  overtimeHours: number;
  inTime: string;
  outTime: string;
}

export type PayrollWorkflowStage =
  | 'HR Preparation'
  | 'HR Verification'
  | 'Accounts Verification'
  | 'Owner Approval'
  | 'Bank Payment Authorization'
  | 'Bank Confirmation'
  | 'Payroll Reconciliation';

export const PAYROLL_WORKFLOW_STAGES: PayrollWorkflowStage[] = [
  'HR Preparation',
  'HR Verification',
  'Accounts Verification',
  'Owner Approval',
  'Bank Payment Authorization',
  'Bank Confirmation',
  'Payroll Reconciliation',
];

export interface PayrollRecord {
  id: string;
  factoryId: string;
  month: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: string;
  orderCode?: string;
  basicSalary?: number;
  allowancesTotal?: number;
  grossSalary: number;
  presentDays: number;
  absentDays: number;
  leaveDays?: number;
  holidayDays?: number;
  absentDeduction?: number;
  leaveHolidayPay?: number;
  overtimeHours: number;
  overtimeAmount: number;
  festivalBonus?: number;
  attendanceBonus?: number;
  bonus: number;
  loanDeduction?: number;
  advanceDeduction: number;
  otherDeduction: number;
  totalEarnings?: number;
  totalDeductions?: number;
  netPayable: number;
  status: 'Pending' | 'Approved' | 'Paid' | 'Failed';
  workflowStage?: PayrollWorkflowStage;
  locked?: boolean;
  paymentMethod?: 'Bank' | 'bKash' | 'Cash';
  bankAccountId?: string;
  accountingPosted?: boolean;
  accountingVoucherNo?: string;
  paymentVoucherNo?: string;
  preparedBy?: string;
  hrVerifiedBy?: string;
  accountsVerifiedBy?: string;
  ownerApprovedBy?: string;
  bankAuthorizedBy?: string;
  reconciledAt?: string;
  paidAt?: string;
  bankRef?: string;
  mfaVerifiedAt?: string;
}

export interface EmployeeBankAccount {
  id: string;
  factoryId: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  branchName: string;
  routingNumber: string;
  paymentMethod: 'Bank' | 'bKash' | 'Nagad' | 'Cash';
  verificationStatus: 'Pending' | 'Verified' | 'Rejected';
  verifiedBy?: string;
  verifiedAt?: string;
  updatedAt: string;
}

export interface BankTemplate {
  id: string;
  bankName: string;
  format: 'CSV' | 'XLS';
  columns: string[];
  debitAccountNumber: string;
  apiIntegrationStatus: 'File Upload Only' | 'Ready for Official API';
}

export type BankPaymentStatus = 'Queued' | 'File Exported' | 'Pending Confirmation' | 'Paid' | 'Failed' | 'Reversed';

export interface BankPaymentTransaction {
  id: string;
  batchId: string;
  batchNo: string;
  factoryId: string;
  payrollId: string;
  month: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: string;
  bankName: string;
  accountNumber: string;
  routingNumber: string;
  amount: number;
  paymentRef: string;
  bankTransactionId?: string;
  status: BankPaymentStatus;
  failureReason?: string;
  retryCount: number;
  idempotencyKey: string;
  exportedAt?: string;
  confirmedAt?: string;
  reconciledBy?: string;
  auditTrail: { timestamp: string; actor: string; note: string }[];
}

export interface BankSalaryBatch {
  id: string;
  batchNo: string;
  factoryId: string;
  month: string;
  departmentFilter: string;
  bankName: string;
  templateId: string;
  totalEmployees: number;
  totalAmount: number;
  paidCount: number;
  pendingCount: number;
  failedCount: number;
  status: 'Draft' | 'Authorized' | 'Exported' | 'Partially Confirmed' | 'Reconciled';
  createdBy: string;
  authorizedBy?: string;
  mfaVerifiedAt?: string;
  createdAt: string;
  exportedAt?: string;
  reconciledAt?: string;
}

export interface EmployeeLoan {
  id: string;
  factoryId: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  type: 'Loan' | 'Advance';
  principalAmount: number;
  monthlyInstallment: number;
  paidAmount: number;
  remainingBalance: number;
  disburseDate: string;
  status: 'Active' | 'Settled';
  reason: string;
}

export interface LeaveRequest {
  id: string;
  factoryId: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  leaveType: 'Casual' | 'Sick' | 'Earned' | 'Maternity' | 'Festival';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  appliedAt: string;
}

export interface NoticeItem {
  id: string;
  factoryId: string;
  title: string;
  body: string;
  category: 'HR' | 'Holiday' | 'Payroll' | 'Safety' | 'General';
  postedBy: string;
  postedAt: string;
}

export interface SubcontractFactory {
  id: string;
  factoryId: string;
  name: string;
  location: string;
  specialty: string;
  contactPerson: string;
  phone: string;
  capacityPerDay: number;
  rating: number;
  complianceStatus: 'Verified' | 'Conditional' | 'Expired';
}

export interface SubcontractWorkOrder {
  id: string;
  factoryId: string;
  workOrderNo: string;
  subcontractFactoryId: string;
  subcontractFactoryName: string;
  orderCode: string;
  styleNumber: string;
  process: 'Cutting' | 'Sewing' | 'Washing' | 'Printing' | 'Embroidery' | 'Finishing';
  issuedQty: number;
  returnedGoodQty: number;
  rejectedQty: number;
  materialIssuedSummary: string;
  materialReturnedSummary: string;
  ratePerPcBdt: number;
  totalCostBdt: number;
  dueDate: string;
  status: 'Open' | 'In Progress' | 'Partially Returned' | 'Completed';
}

export interface GateVehicleLog {
  id: string;
  factoryId: string;
  entryNo: string;
  vehicleNumber: string;
  vehicleType: 'Truck' | 'Covered Van' | 'Pickup' | 'Staff Bus' | 'Visitor Car';
  driverName: string;
  driverPhone: string;
  purpose: 'Material Delivery' | 'Finished Goods Export' | 'Subcontract Dispatch' | 'Waste Removal' | 'Visitor';
  referenceNo?: string;
  entryTime: string;
  exitTime?: string;
  guardName: string;
  status: 'Inside' | 'Exited';
}

export interface SparePart {
  id: string;
  factoryId: string;
  partCode: string;
  name: string;
  machineType: string;
  availableQty: number;
  reorderLevel: number;
  unitPriceBdt: number;
  location: string;
  lastUsedDate?: string;
}

export interface FactoryAsset {
  id: string;
  factoryId: string;
  assetCode: string;
  name: string;
  category: 'Machinery' | 'Generator' | 'Boiler' | 'Vehicle' | 'IT & ERP' | 'Building Fixture';
  purchaseDate: string;
  purchaseCostBdt: number;
  salvageValueBdt: number;
  usefulLifeYears: number;
  depreciationMethod: 'Straight-Line' | 'Declining Balance';
  location: string;
  status: 'Active' | 'Disposed' | 'Under Repair';
}

export interface LCRecord {
  id: string;
  factoryId: string;
  lcNumber: string;
  lcType: 'Export LC' | 'Back-to-Back LC';
  bankName: string;
  partyName: string;
  orderCode: string;
  currency: CurrencyCode;
  amount: number;
  marginPercent: number;
  issueDate: string;
  expiryDate: string;
  shipmentDeadline: string;
  linkedExportLcNo?: string;
  status: 'Draft' | 'Opened' | 'Amended' | 'Shipped' | 'Realized' | 'Expired';
}

export interface FactoryDocument {
  id: string;
  factoryId: string;
  docNo: string;
  title: string;
  category: 'Tech Pack' | 'LC Document' | 'Payroll Batch' | 'Compliance' | 'Invoice' | 'Contract' | 'SOP';
  linkedRef?: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  accessLevel: 'All Staff' | 'Managers' | 'HR & Finance' | 'Owner Only';
}

export interface InternalApprovalRequest {
  id: string;
  factoryId: string;
  requestNo: string;
  type: 'Payroll Approval' | 'Bank Payment' | 'Purchase Order' | 'Stock Adjustment' | 'Leave Request' | 'Expense';
  title: string;
  requestedBy: string;
  requestedAt: string;
  amountBdt?: number;
  requiredRole: UserRole;
  status: 'Pending' | 'Approved' | 'Rejected';
  decisionBy?: string;
  decisionAt?: string;
  decisionNote?: string;
  linkedEntityId?: string;
  mfaRequired?: boolean;
}

export interface QualityInspection {
  id: string;
  factoryId: string;
  inspectionNo: string;
  orderId: string;
  orderCode: string;
  styleNumber: string;
  stage: 'Fabric 4-Point' | 'Cutting' | 'Inline' | 'Endline' | 'Washing' | 'Finishing' | 'Final AQL';
  date: string;
  lotQty: number;
  sampleQty: number;
  criticalDefects: number;
  majorDefects: number;
  minorDefects: number;
  alterQty: number;
  rejectQty: number;
  aqlLevel: string;
  fabricPointsPer100SqYd?: number;
  result: 'Pass' | 'Fail' | 'Conditional';
  correctiveAction: string;
  inspector: string;
}

export interface PurchaseOrder {
  id: string;
  factoryId: string;
  poNo: string;
  supplierId: string;
  supplierName: string;
  itemSummary: string;
  orderCode?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  currency: CurrencyCode;
  requisitionNo: string;
  expectedDate: string;
  status: 'Requisition' | 'Approved' | 'Ordered' | 'Partially Received' | 'Received' | 'Returned';
  quotationNote?: string;
}

export interface ShipmentRecord {
  id: string;
  factoryId: string;
  shipmentNo: string;
  orderId: string;
  orderCode: string;
  buyerName: string;
  styleNumber: string;
  invoiceNo: string;
  proformaNo: string;
  challanNo: string;
  vesselOrFlight: string;
  portOfDischarge: string;
  shipmentDate: string;
  cartonCount: number;
  qtyShipped: number;
  orderQtyTotal: number;
  netWeightKg: number;
  grossWeightKg: number;
  cartonLengthCm: number;
  cartonWidthCm: number;
  cartonHeightCm: number;
  cbm: number;
  inspectionPassed: boolean;
  docsChecklist: {
    packingList: boolean;
    commercialInvoice: boolean;
    billOfLading: boolean;
    certificateOfOrigin: boolean;
    gspForm: boolean;
  };
  status: 'Planned' | 'Packing' | 'In Transit' | 'Delivered';
}

export interface AccountHead {
  id: string;
  factoryId: string;
  code: string;
  name: string;
  type: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
  balance: number;
}

export interface JournalLine {
  accountId: string;
  accountName: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface JournalEntry {
  id: string;
  factoryId: string;
  voucherNo: string;
  date: string;
  narration: string;
  reference: string;
  orderCode?: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  status: 'Draft' | 'Posted' | 'Reversed';
  createdBy: string;
}

export interface MachineAsset {
  id: string;
  factoryId: string;
  machineCode: string;
  type: string;
  brand: string;
  lineName: string;
  purchaseDate: string;
  lastMaintenanceDate: string;
  nextMaintenanceDate: string;
  downtimeHours: number;
  maintenanceCost: number;
  status: 'Operational' | 'Under Maintenance' | 'Breakdown';
}

export interface ComplianceDocument {
  id: string;
  factoryId: string;
  title: string;
  category: 'License' | 'Audit' | 'Certificate' | 'Fire Safety' | 'Environmental';
  authority: string;
  referenceNo: string;
  issueDate: string;
  expiryDate: string;
  status: 'Valid' | 'Expiring Soon' | 'Expired';
  capaNote?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  date: string;
  read: boolean;
  targetModule?: ModuleKey;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  module: string;
  details: string;
}

export interface RolePermissionMatrix {
  role: UserRole;
  view: boolean;
  create: boolean;
  edit: boolean;
  approve: boolean;
  export: boolean;
  delete: boolean;
  restrictedFinance: boolean;
  restrictedHR: boolean;
}

export interface ERPState {
  company: CompanyConfig;
  factories: FactoryUnit[];
  activeFactoryId: string;
  currentRole: UserRole;
  buyers: Buyer[];
  suppliers: Supplier[];
  orders: Order[];
  productionEntries: ProductionEntry[];
  inventoryItems: InventoryItem[];
  stockTransactions: StockTransaction[];
  costingSheets: CostingSheet[];
  fabricBookings: FabricBooking[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  payroll: PayrollRecord[];
  bankAccounts: EmployeeBankAccount[];
  bankTemplates: BankTemplate[];
  bankBatches: BankSalaryBatch[];
  bankTransactions: BankPaymentTransaction[];
  loans: EmployeeLoan[];
  leaveRequests: LeaveRequest[];
  notices: NoticeItem[];
  subcontractFactories: SubcontractFactory[];
  subcontractWorkOrders: SubcontractWorkOrder[];
  gateVehicles: GateVehicleLog[];
  spareParts: SparePart[];
  factoryAssets: FactoryAsset[];
  lcRecords: LCRecord[];
  factoryDocuments: FactoryDocument[];
  approvalRequests: InternalApprovalRequest[];
  qualityInspections: QualityInspection[];
  purchaseOrders: PurchaseOrder[];
  shipments: ShipmentRecord[];
  accounts: AccountHead[];
  journalEntries: JournalEntry[];
  machines: MachineAsset[];
  complianceDocs: ComplianceDocument[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  rolePermissions: RolePermissionMatrix[];
  activeSelfServiceEmpId?: string;
}
