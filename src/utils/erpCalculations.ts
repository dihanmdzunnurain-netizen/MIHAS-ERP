import {
  CostingSheet,
  CurrencyCode,
  ExchangeRates,
  FabricBooking,
  JournalLine,
} from '../types/erp';

/**
 * Convert an amount from one currency to another using configured BDT-base exchange rates.
 * Rates represent how many BDT equal 1 unit of the given currency (BDT = 1).
 */
export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRates
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const fromRate = rates[from] || 1;
  const toRate = rates[to] || 1;
  const inBdt = amount * fromRate;
  return inBdt / toRate;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  decimals = 0
): string {
  const symbolMap: Record<CurrencyCode, string> = {
    BDT: '৳',
    USD: '$',
    EUR: '€',
    GBP: '£',
  };
  const safeVal = Number.isFinite(amount) ? amount : 0;
  const formatted = safeVal.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${symbolMap[currency]}${formatted}`;
}

/**
 * Automatic Garments Costing calculation.
 * Computes fabric cost (with wastage), trims, CM (cutting+sewing+washing+finishing+packing+print+emb),
 * overhead, transport, subcontract, export/bank charges, break-even, FOB, markup, profit.
 */
export interface CostingResult {
  fabricCostPerPc: number;
  accessoriesCostPerPc: number;
  manufacturingCostPerPc: number;
  totalOverheadAndLogisticsPerPc: number;
  bankChargePerPc: number;
  totalCostPerPiece: number;
  breakEvenPrice: number;
  suggestedFobPrice: number;
  profitPerPiece: number;
  markupPercent: number;
  totalOrderCost: number;
  totalOrderRevenue: number;
  estimatedOrderProfit: number;
}

export function calculateGarmentCosting(sheet: Omit<CostingSheet, 'id' | 'factoryId' | 'styleNumber' | 'category' | 'stage' | 'currency' | 'date'>): CostingResult {
  const wastageFactor = 1 + Math.max(0, sheet.fabricWastagePercent) / 100;
  const fabricCostPerPc = sheet.fabricConsumption * sheet.fabricPrice * wastageFactor;
  const accessoriesCostPerPc = Math.max(0, sheet.accessoriesCost);
  const manufacturingCostPerPc =
    Math.max(0, sheet.cuttingCost) +
    Math.max(0, sheet.sewingCost) +
    Math.max(0, sheet.washingCost) +
    Math.max(0, sheet.printingCost) +
    Math.max(0, sheet.embroideryCost) +
    Math.max(0, sheet.finishingCost) +
    Math.max(0, sheet.packingCost);

  const totalOverheadAndLogisticsPerPc =
    Math.max(0, sheet.transportCost) +
    Math.max(0, sheet.overheadCost) +
    Math.max(0, sheet.subcontractCost) +
    Math.max(0, sheet.exportCharge) +
    Math.max(0, sheet.otherExpense);

  const baseCostBeforeBank = fabricCostPerPc + accessoriesCostPerPc + manufacturingCostPerPc + totalOverheadAndLogisticsPerPc;
  const bankRate = Math.min(20, Math.max(0, sheet.bankChargePercent)) / 100;
  const bankChargePerPc = baseCostBeforeBank * bankRate;
  const totalCostPerPiece = baseCostBeforeBank + bankChargePerPc;
  const breakEvenPrice = totalCostPerPiece;

  const marginRatio = Math.min(80, Math.max(0, sheet.profitMarginPercent)) / 100;
  const suggestedFobPrice = marginRatio < 1 ? totalCostPerPiece / (1 - marginRatio) : totalCostPerPiece;
  const profitPerPiece = suggestedFobPrice - totalCostPerPiece;
  const markupPercent = totalCostPerPiece > 0 ? (profitPerPiece / totalCostPerPiece) * 100 : 0;

  const qty = Math.max(0, sheet.orderQty);
  const roundedCost = round2(totalCostPerPiece);
  const roundedFob = round2(suggestedFobPrice);
  const roundedProfit = round2(roundedFob - roundedCost);
  return {
    fabricCostPerPc: round2(fabricCostPerPc),
    accessoriesCostPerPc: round2(accessoriesCostPerPc),
    manufacturingCostPerPc: round2(manufacturingCostPerPc),
    totalOverheadAndLogisticsPerPc: round2(totalOverheadAndLogisticsPerPc),
    bankChargePerPc: round2(bankChargePerPc),
    totalCostPerPiece: roundedCost,
    breakEvenPrice: roundedCost,
    suggestedFobPrice: roundedFob,
    profitPerPiece: roundedProfit,
    markupPercent: round2(markupPercent),
    totalOrderCost: round2(roundedCost * qty),
    totalOrderRevenue: round2(roundedFob * qty),
    estimatedOrderProfit: round2(roundedProfit * qty),
  };
}

/**
 * Automatic Fabric Consumption & Bulk Booking Calculator.
 * Avoids double-counting allowances already included in approved consumption.
 */
export interface FabricBookingResult {
  baseConsumptionPerPc: number;
  effectiveConsumptionPerPc: number;
  totalNetRequirement: number;
  shrinkageAndWastageQty: number;
  totalGrossRequirement: number;
  additionalPurchaseQty: number;
  totalBookingCost: number;
  convertedYdsToMtr: number;
  convertedMtrToYds: number;
}

export function calculateFabricBooking(
  input: Pick<
    FabricBooking,
    | 'orderQty'
    | 'markerLength'
    | 'piecesPerMarker'
    | 'markerEfficiencyPercent'
    | 'approvedConsumptionPerPc'
    | 'allowanceAlreadyIncluded'
    | 'shrinkagePercent'
    | 'wastagePercent'
    | 'existingStockQty'
    | 'unitPrice'
    | 'fabricUnit'
  >
): FabricBookingResult {
  const qty = Math.max(0, input.orderQty);
  const markerEffFactor =
    input.markerEfficiencyPercent > 0 && input.markerEfficiencyPercent <= 100
      ? input.markerEfficiencyPercent / 100
      : 1;

  // If approved consumption is supplied, use it directly; else calculate from CAD marker length / piecesPerMarker
  const rawFromMarker =
    input.piecesPerMarker > 0
      ? (input.markerLength / input.piecesPerMarker) / Math.max(0.5, markerEffFactor)
      : 0;

  const baseConsumptionPerPc =
    input.approvedConsumptionPerPc !== null && input.approvedConsumptionPerPc > 0
      ? input.approvedConsumptionPerPc
      : rawFromMarker;

  // Prevent double-counting allowances if approved consumption already includes them
  const totalAllowancePercent = input.allowanceAlreadyIncluded
    ? 0
    : Math.max(0, input.shrinkagePercent) + Math.max(0, input.wastagePercent);

  const totalNetRequirement = baseConsumptionPerPc * qty;
  const shrinkageAndWastageQty = totalNetRequirement * (totalAllowancePercent / 100);
  const totalGrossRequirement = totalNetRequirement + shrinkageAndWastageQty;
  const effectiveConsumptionPerPc = qty > 0 ? totalGrossRequirement / qty : baseConsumptionPerPc;

  const additionalPurchaseQty = Math.max(0, totalGrossRequirement - Math.max(0, input.existingStockQty));
  const totalBookingCost = additionalPurchaseQty * Math.max(0, input.unitPrice);

  const convertedYdsToMtr = input.fabricUnit === 'yds' ? totalGrossRequirement * 0.9144 : totalGrossRequirement;
  const convertedMtrToYds = input.fabricUnit === 'mtr' ? totalGrossRequirement / 0.9144 : totalGrossRequirement;

  return {
    baseConsumptionPerPc: round3(baseConsumptionPerPc),
    effectiveConsumptionPerPc: round3(effectiveConsumptionPerPc),
    totalNetRequirement: round2(totalNetRequirement),
    shrinkageAndWastageQty: round2(shrinkageAndWastageQty),
    totalGrossRequirement: round2(totalGrossRequirement),
    additionalPurchaseQty: round2(additionalPurchaseQty),
    totalBookingCost: round2(totalBookingCost),
    convertedYdsToMtr: round2(convertedYdsToMtr),
    convertedMtrToYds: round2(convertedMtrToYds),
  };
}

/**
 * Production entry calculation & validation.
 * Prevents negative numbers, goodQty > actualQty, and computes efficiency.
 */
export function evaluateProductionEntry(params: {
  targetQty: number;
  actualQty: number;
  rejectQty: number;
  alterQty: number;
  reworkQty: number;
}): { goodQty: number; efficiencyPercent: number; valid: boolean; error?: string } {
  const { targetQty, actualQty, rejectQty, alterQty, reworkQty } = params;
  if ([targetQty, actualQty, rejectQty, alterQty, reworkQty].some((n) => n < 0 || !Number.isFinite(n))) {
    return { goodQty: 0, efficiencyPercent: 0, valid: false, error: 'Quantities cannot be negative.' };
  }
  const defectSum = rejectQty + alterQty;
  if (defectSum > actualQty) {
    return {
      goodQty: 0,
      efficiencyPercent: 0,
      valid: false,
      error: 'Rejected + Alteration quantity cannot exceed Actual production.',
    };
  }
  const goodQty = actualQty - defectSum;
  const efficiencyPercent = targetQty > 0 ? round2((goodQty / targetQty) * 100) : 0;
  return { goodQty, efficiencyPercent, valid: true };
}

/**
 * Inventory ledger stock adjustment validation (prevents negative stock).
 */
export function computeNewStockBalance(
  currentAvailable: number,
  txType: 'OPENING' | 'GRN' | 'STOCK_IN' | 'ISSUE' | 'RETURN' | 'TRANSFER' | 'ADJUSTMENT',
  qty: number
): { balanceAfter: number; valid: boolean; error?: string } {
  if (!Number.isFinite(qty) || qty <= 0) {
    return { balanceAfter: currentAvailable, valid: false, error: 'Transaction quantity must be greater than zero.' };
  }
  const isOutflow = txType === 'ISSUE' || txType === 'TRANSFER';
  const next = isOutflow ? currentAvailable - qty : currentAvailable + qty;
  if (next < 0) {
    return {
      balanceAfter: currentAvailable,
      valid: false,
      error: `Insufficient stock. Available: ${currentAvailable}, Requested: ${qty}.`,
    };
  }
  return { balanceAfter: round2(next), valid: true };
}

/**
 * Double-entry journal balance validator.
 */
export function validateDoubleEntryJournal(lines: JournalLine[]): {
  totalDebit: number;
  totalCredit: number;
  difference: number;
  balanced: boolean;
} {
  const totalDebit = round2(lines.reduce((acc, l) => acc + Math.max(0, Number(l.debit) || 0), 0));
  const totalCredit = round2(lines.reduce((acc, l) => acc + Math.max(0, Number(l.credit) || 0), 0));
  const difference = round2(Math.abs(totalDebit - totalCredit));
  return {
    totalDebit,
    totalCredit,
    difference,
    balanced: totalDebit > 0 && difference < 0.01,
  };
}

/**
 * Export carton CBM calculation (L x W x H in cm * cartons / 1,000,000).
 */
export function calculateCartonCBM(
  lengthCm: number,
  widthCm: number,
  heightCm: number,
  cartonCount: number
): number {
  if ([lengthCm, widthCm, heightCm, cartonCount].some((v) => v <= 0 || !Number.isFinite(v))) {
    return 0;
  }
  return round3(((lengthCm * widthCm * heightCm) / 1_000_000) * cartonCount);
}

/**
 * Bangladesh Labor Law compliant salary & overtime estimator.
 * OT Rate = (Basic / 208) * overtimeMultiplier (typically 2x basic hourly rate).
 */
export function calculateMonthlyPayroll(params: {
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  transportAllowance: number;
  foodAllowance: number;
  workingDays: number;
  absentDays: number;
  overtimeHours: number;
  overtimeMultiplier: number;
  bonus: number;
  advanceDeduction: number;
  otherDeduction: number;
}): {
  grossSalary: number;
  absentDeduction: number;
  overtimeAmount: number;
  netPayable: number;
} {
  const grossSalary =
    params.basicSalary +
    params.houseRentAllowance +
    params.medicalAllowance +
    params.transportAllowance +
    params.foodAllowance;
  const workingDays = Math.max(1, params.workingDays);
  const absentDeduction = (params.basicSalary / workingDays) * Math.max(0, params.absentDays);
  const hourlyBasic = params.basicSalary / 208;
  const overtimeAmount = hourlyBasic * Math.max(1, params.overtimeMultiplier) * Math.max(0, params.overtimeHours);
  const netPayable = Math.max(
    0,
    grossSalary + overtimeAmount + Math.max(0, params.bonus) - absentDeduction - Math.max(0, params.advanceDeduction) - Math.max(0, params.otherDeduction)
  );
  return {
    grossSalary: round2(grossSalary),
    absentDeduction: round2(absentDeduction),
    overtimeAmount: round2(overtimeAmount),
    netPayable: round2(netPayable),
  };
}

/**
 * Quality defect percentage calculation.
 */
export function calculateDefectPercent(
  critical: number,
  major: number,
  minor: number,
  sampleQty: number
): number {
  if (sampleQty <= 0) return 0;
  return round2(((Math.max(0, critical) + Math.max(0, major) + Math.max(0, minor)) / sampleQty) * 100);
}

/**
 * Safe CSV export helper with formula injection protection.
 */
export function exportToCSV(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const escapeCell = (value: string | number | boolean): string => {
    const str = String(value ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    const escaped = neutralized.replace(/"/g, '""');
    return `"${escaped}"`;
  };
  const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Safe Excel-compatible SpreadsheetML (.xls) export with XML escaping and formula-injection guard.
 * Opens directly in Microsoft Excel & LibreOffice with zero extra dependencies.
 */
export function exportToExcelXML(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | boolean)[][]
): void {
  const xmlEsc = (val: string | number | boolean): string => {
    const raw = String(val ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return neutralized
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };
  const safeSheet = xmlEsc(sheetName).slice(0, 31) || 'Sheet1';
  const headerXml = `<Row>${headers
    .map((h) => `<Cell><Data ss:Type="String">${xmlEsc(h)}</Data></Cell>`)
    .join('')}</Row>`;
  const bodyXml = rows
    .map(
      (r) =>
        `<Row>${r
          .map((cell) => {
            const isNum = typeof cell === 'number' && Number.isFinite(cell);
            return isNum
              ? `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`
              : `<Cell><Data ss:Type="String">${xmlEsc(cell)}</Data></Cell>`;
          })
          .join('')}</Row>`
    )
    .join('');
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${safeSheet}">
  <Table>${headerXml}${bodyXml}</Table>
 </Worksheet>
</Workbook>`;
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Advanced Monthly Payroll Calculation (Bangladesh Labor Law configurable).
 * Supports attendance-based deductions, leave/holiday pay, approved OT (2x basic/208h),
 * festival bonus, attendance bonus, loan installment, advance salary & authorized deductions.
 */
export function calculateAdvancedPayroll(params: {
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  transportAllowance: number;
  foodAllowance: number;
  workingDays: number;
  absentDays: number;
  leaveDays: number;
  holidayDays: number;
  overtimeHours: number;
  overtimeMultiplier: number;
  festivalBonus: number;
  attendanceBonus: number;
  loanDeduction: number;
  advanceDeduction: number;
  otherDeduction: number;
}): {
  allowancesTotal: number;
  grossSalary: number;
  presentDays: number;
  absentDeduction: number;
  leaveHolidayPay: number;
  overtimeAmount: number;
  totalBonus: number;
  totalEarnings: number;
  totalDeductions: number;
  netPayable: number;
} {
  const workingDays = Math.max(1, params.workingDays);
  const absentDays = Math.max(0, Math.min(workingDays, params.absentDays));
  const leaveDays = Math.max(0, params.leaveDays);
  const holidayDays = Math.max(0, params.holidayDays);
  const presentDays = Math.max(0, workingDays - absentDays - leaveDays - holidayDays);

  const allowancesTotal =
    Math.max(0, params.houseRentAllowance) +
    Math.max(0, params.medicalAllowance) +
    Math.max(0, params.transportAllowance) +
    Math.max(0, params.foodAllowance);
  const grossSalary = Math.max(0, params.basicSalary) + allowancesTotal;

  // Attendance-based deduction only for unauthorized absent days
  const dailyBasic = Math.max(0, params.basicSalary) / workingDays;
  const absentDeduction = dailyBasic * absentDays;
  // Paid leave & statutory holiday allowance (already included in gross; tracked separately for transparency)
  const leaveHolidayPay = dailyBasic * (leaveDays + holidayDays);

  const hourlyBasic = Math.max(0, params.basicSalary) / 208;
  const overtimeAmount = hourlyBasic * Math.max(1, params.overtimeMultiplier) * Math.max(0, params.overtimeHours);

  const effectiveAttBonus = absentDays === 0 ? Math.max(0, params.attendanceBonus) : 0;
  const totalBonus = Math.max(0, params.festivalBonus) + effectiveAttBonus;

  const totalEarnings = grossSalary + overtimeAmount + totalBonus;
  const totalDeductions =
    absentDeduction +
    Math.max(0, params.loanDeduction) +
    Math.max(0, params.advanceDeduction) +
    Math.max(0, params.otherDeduction);
  const netPayable = Math.max(0, totalEarnings - totalDeductions);

  return {
    allowancesTotal: round2(allowancesTotal),
    grossSalary: round2(grossSalary),
    presentDays,
    absentDeduction: round2(absentDeduction),
    leaveHolidayPay: round2(leaveHolidayPay),
    overtimeAmount: round2(overtimeAmount),
    totalBonus: round2(totalBonus),
    totalEarnings: round2(totalEarnings),
    totalDeductions: round2(totalDeductions),
    netPayable: round2(netPayable),
  };
}

/**
 * Masks sensitive employee bank account numbers for unauthorized users.
 * Always keeps at most the last 4 digits visible when masked.
 */
export function maskAccountNumber(accountNumber: string, authorized: boolean): string {
  const clean = String(accountNumber ?? '').trim();
  if (!clean) return '—';
  if (authorized) return clean;
  if (clean.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(10, clean.length - 4))}${clean.slice(-4)}`;
}

/**
 * 7-stage Payroll Approval Workflow Gate.
 * Enforces sequential transitions, role-based authorization, and configurable approval limits.
 */
export function canAdvancePayrollStage(params: {
  currentStage: string;
  targetStage: string;
  role: string;
  amountBdt: number;
  hrLimitBdt?: number;
  accountsLimitBdt?: number;
  ownerLimitBdt?: number;
}): { allowed: boolean; reason?: string; requiresMfa: boolean } {
  const stages = [
    'HR Preparation',
    'HR Verification',
    'Accounts Verification',
    'Owner Approval',
    'Bank Payment Authorization',
    'Bank Confirmation',
    'Payroll Reconciliation',
  ];
  const curIdx = stages.indexOf(params.currentStage);
  const nextIdx = stages.indexOf(params.targetStage);
  if (curIdx === -1 || nextIdx === -1) {
    return { allowed: false, reason: 'Invalid workflow stage.', requiresMfa: false };
  }
  if (nextIdx !== curIdx + 1) {
    return {
      allowed: false,
      reason: `Cannot jump from "${params.currentStage}" to "${params.targetStage}". Follow sequential approval steps.`,
      requiresMfa: false,
    };
  }

  const isTop = ['Super Admin', 'Factory Owner'].includes(params.role);
  const roleMap: Record<string, string[]> = {
    'HR Verification': ['HR Manager', 'General Manager', 'Factory Owner', 'Super Admin'],
    'Accounts Verification': ['Accounts Manager', 'General Manager', 'Factory Owner', 'Super Admin'],
    'Owner Approval': ['Factory Owner', 'Super Admin'],
    'Bank Payment Authorization': ['Factory Owner', 'Super Admin', 'Accounts Manager'],
    'Bank Confirmation': ['Accounts Manager', 'Factory Owner', 'Super Admin'],
    'Payroll Reconciliation': ['Accounts Manager', 'General Manager', 'Factory Owner', 'Super Admin'],
  };
  const allowedRoles = roleMap[params.targetStage] || [];
  if (!allowedRoles.includes(params.role)) {
    return {
      allowed: false,
      reason: `Role "${params.role}" is not permitted to perform "${params.targetStage}".`,
      requiresMfa: false,
    };
  }

  if (params.targetStage === 'HR Verification' && params.hrLimitBdt && !isTop && params.amountBdt > params.hrLimitBdt) {
    return {
      allowed: false,
      reason: `Amount exceeds HR verification limit (৳${params.hrLimitBdt.toLocaleString()}). Escalate to Owner/Super Admin.`,
      requiresMfa: false,
    };
  }
  if (params.targetStage === 'Accounts Verification' && params.accountsLimitBdt && !isTop && params.amountBdt > params.accountsLimitBdt) {
    return {
      allowed: false,
      reason: `Amount exceeds Accounts verification limit (৳${params.accountsLimitBdt.toLocaleString()}). Escalate to Owner/Super Admin.`,
      requiresMfa: false,
    };
  }

  const requiresMfa =
    params.targetStage === 'Owner Approval' ||
    params.targetStage === 'Bank Payment Authorization';
  return { allowed: true, requiresMfa };
}

/**
 * Prevents duplicate bank salary payments for the same employee and payroll month.
 * Failed or Reversed transactions may be retried without creating a duplicate payout.
 */
export function buildPaymentIdempotencyKey(employeeId: string, month: string): string {
  return `${employeeId.trim()}::${month.trim()}`;
}

export function isDuplicateActivePayment(
  existingTxs: { idempotencyKey: string; status: string }[],
  idempotencyKey: string
): boolean {
  return existingTxs.some(
    (tx) =>
      tx.idempotencyKey === idempotencyKey &&
      tx.status !== 'Failed' &&
      tx.status !== 'Reversed'
  );
}

/**
 * Reconciles imported bank confirmation rows against pending batch transactions.
 * CRITICAL: Never marks Paid merely because a file was exported — requires explicit
 * bank status ("SUCCESS" / "PAID" / "SETTLED") plus a non-empty bank transaction reference.
 */
export interface BankConfirmationInput {
  paymentRef: string;
  bankTransactionId: string;
  status: string;
  failureReason?: string;
}

export function reconcileBankConfirmations<
  T extends { id: string; paymentRef: string; status: string; amount: number }
>(
  transactions: T[],
  confirmations: BankConfirmationInput[]
): {
  matchedPaidIds: string[];
  matchedFailedIds: string[];
  ignoredRows: { paymentRef: string; reason: string }[];
  confirmedMap: Record<string, { status: 'Paid' | 'Failed'; bankTransactionId?: string; failureReason?: string }>;
} {
  const matchedPaidIds: string[] = [];
  const matchedFailedIds: string[] = [];
  const ignoredRows: { paymentRef: string; reason: string }[] = [];
  const confirmedMap: Record<string, { status: 'Paid' | 'Failed'; bankTransactionId?: string; failureReason?: string }> = {};

  for (const row of confirmations) {
    const ref = row.paymentRef.trim();
    const match = transactions.find((t) => t.paymentRef === ref);
    if (!match) {
      ignoredRows.push({ paymentRef: ref || '(blank)', reason: 'Reference not found in batch' });
      continue;
    }
    if (match.status === 'Paid') {
      ignoredRows.push({ paymentRef: ref, reason: 'Already confirmed as Paid (duplicate ignored)' });
      continue;
    }
    const normStatus = row.status.trim().toUpperCase();
    if (normStatus === 'SUCCESS' || normStatus === 'PAID' || normStatus === 'SETTLED') {
      if (!row.bankTransactionId.trim()) {
        ignoredRows.push({ paymentRef: ref, reason: 'Missing bank transaction ID — cannot mark Paid' });
        continue;
      }
      matchedPaidIds.push(match.id);
      confirmedMap[match.id] = { status: 'Paid', bankTransactionId: row.bankTransactionId.trim() };
    } else if (normStatus === 'FAILED' || normStatus === 'REJECTED' || normStatus === 'RETURNED') {
      matchedFailedIds.push(match.id);
      confirmedMap[match.id] = {
        status: 'Failed',
        bankTransactionId: row.bankTransactionId.trim() || undefined,
        failureReason: row.failureReason?.trim() || 'Rejected by bank',
      };
    } else {
      ignoredRows.push({ paymentRef: ref, reason: `Unverified status "${row.status}" — kept pending` });
    }
  }
  return { matchedPaidIds, matchedFailedIds, ignoredRows, confirmedMap };
}

/**
 * Factory Fixed Asset Depreciation Calculator (Straight-Line or Declining Balance).
 */
export function calculateAssetDepreciation(params: {
  purchaseCostBdt: number;
  salvageValueBdt: number;
  usefulLifeYears: number;
  method: 'Straight-Line' | 'Declining Balance';
  elapsedYears: number;
}): {
  annualDepreciation: number;
  accumulatedDepreciation: number;
  bookValue: number;
} {
  const cost = Math.max(0, params.purchaseCostBdt);
  const salvage = Math.max(0, Math.min(cost, params.salvageValueBdt));
  const life = Math.max(1, params.usefulLifeYears);
  const elapsed = Math.max(0, Math.min(life, params.elapsedYears));

  if (params.method === 'Straight-Line') {
    const annual = (cost - salvage) / life;
    const accumulated = Math.min(cost - salvage, annual * elapsed);
    return {
      annualDepreciation: round2(annual),
      accumulatedDepreciation: round2(accumulated),
      bookValue: round2(Math.max(salvage, cost - accumulated)),
    };
  }

  // Double Declining Balance capped at salvage value
  const rate = Math.min(1, 2 / life);
  let book = cost;
  let lastAnnual = 0;
  for (let y = 0; y < Math.floor(elapsed); y++) {
    lastAnnual = Math.min(book - salvage, book * rate);
    book -= lastAnnual;
  }
  const frac = elapsed - Math.floor(elapsed);
  if (frac > 0 && book > salvage) {
    const partial = Math.min(book - salvage, book * rate * frac);
    book -= partial;
    lastAnnual = book * rate;
  } else if (elapsed === 0) {
    lastAnnual = Math.min(cost - salvage, cost * rate);
  }
  const accumulated = cost - book;
  return {
    annualDepreciation: round2(lastAnnual),
    accumulatedDepreciation: round2(accumulated),
    bookValue: round2(Math.max(salvage, book)),
  };
}

/**
 * Generates balanced double-entry accounting lines for approved payroll accrual
 * (Dr Salary Expense = Cr Salary Payable + Loan Receivable + Advance Salary).
 */
export function buildPayrollAccrualJournal(params: {
  grossSalaryPlusOtBonus: number;
  absentDeduction: number;
  loanDeduction: number;
  advanceDeduction: number;
  otherDeduction: number;
  salaryExpenseAccountId: string;
  salaryExpenseAccountName: string;
  salaryPayableAccountId: string;
  salaryPayableAccountName: string;
  loanReceivableAccountId: string;
  loanReceivableAccountName: string;
  advanceSalaryAccountId: string;
  advanceSalaryAccountName: string;
}): JournalLine[] {
  const expense = round2(Math.max(0, params.grossSalaryPlusOtBonus - params.absentDeduction - params.otherDeduction));
  const loanCr = round2(Math.max(0, params.loanDeduction));
  const advCr = round2(Math.max(0, params.advanceDeduction));
  const payableCr = round2(Math.max(0, expense - loanCr - advCr));

  const lines: JournalLine[] = [
    {
      accountId: params.salaryExpenseAccountId,
      accountName: params.salaryExpenseAccountName,
      debit: expense,
      credit: 0,
      memo: 'Approved monthly salary expense',
    },
  ];
  if (payableCr > 0) {
    lines.push({
      accountId: params.salaryPayableAccountId,
      accountName: params.salaryPayableAccountName,
      debit: 0,
      credit: payableCr,
      memo: 'Net salary payable to employees',
    });
  }
  if (loanCr > 0) {
    lines.push({
      accountId: params.loanReceivableAccountId,
      accountName: params.loanReceivableAccountName,
      debit: 0,
      credit: loanCr,
      memo: 'Loan installment recovery',
    });
  }
  if (advCr > 0) {
    lines.push({
      accountId: params.advanceSalaryAccountId,
      accountName: params.advanceSalaryAccountName,
      debit: 0,
      credit: advCr,
      memo: 'Advance salary recovery',
    });
  }
  return lines;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
