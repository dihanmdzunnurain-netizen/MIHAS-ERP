import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartonCBM,
  calculateDefectPercent,
  calculateFabricBooking,
  calculateGarmentCosting,
  calculateMonthlyPayroll,
  computeNewStockBalance,
  convertCurrency,
  evaluateProductionEntry,
  validateDoubleEntryJournal,
} from './erpCalculations';

test('convertCurrency converts USD to BDT and back accurately', () => {
  const rates = { BDT: 1, USD: 120, EUR: 130, GBP: 152 };
  assert.equal(convertCurrency(100, 'USD', 'BDT', rates), 12000);
  assert.equal(convertCurrency(12000, 'BDT', 'USD', rates), 100);
  assert.equal(convertCurrency(500, 'BDT', 'BDT', rates), 500);
});

test('calculateGarmentCosting computes FOB, break-even, markup and profit correctly', () => {
  const res = calculateGarmentCosting({
    orderQty: 10000,
    fabricConsumption: 1.5,
    fabricPrice: 3.0,
    fabricWastagePercent: 5,
    accessoriesCost: 1.1,
    cuttingCost: 0.25,
    sewingCost: 1.2,
    washingCost: 0.65,
    printingCost: 0,
    embroideryCost: 0,
    finishingCost: 0.2,
    packingCost: 0.15,
    transportCost: 0.1,
    overheadCost: 0.5,
    subcontractCost: 0,
    bankChargePercent: 1,
    exportCharge: 0.12,
    otherExpense: 0,
    profitMarginPercent: 15,
  });
  // Fabric = 1.5 * 3 * 1.05 = 4.725
  assert.equal(res.fabricCostPerPc, 4.73);
  assert.equal(res.accessoriesCostPerPc, 1.1);
  assert.equal(res.manufacturingCostPerPc, 2.45);
  assert.ok(res.suggestedFobPrice > res.breakEvenPrice);
  assert.ok(res.estimatedOrderProfit > 0);
  assert.equal(res.totalOrderCost, Math.round(res.totalCostPerPiece * 10000 * 100) / 100);
});

test('calculateFabricBooking avoids double-counting allowance when already included', () => {
  const withoutDoubleCount = calculateFabricBooking({
    orderQty: 5000,
    markerLength: 4.5,
    piecesPerMarker: 3,
    markerEfficiencyPercent: 85,
    approvedConsumptionPerPc: 1.6,
    allowanceAlreadyIncluded: true,
    shrinkagePercent: 3,
    wastagePercent: 4,
    existingStockQty: 2000,
    unitPrice: 280,
    fabricUnit: 'yds',
  });
  assert.equal(withoutDoubleCount.shrinkageAndWastageQty, 0);
  assert.equal(withoutDoubleCount.totalGrossRequirement, 8000);
  assert.equal(withoutDoubleCount.additionalPurchaseQty, 6000);
  assert.equal(withoutDoubleCount.totalBookingCost, 1680000);

  const withAllowance = calculateFabricBooking({
    orderQty: 5000,
    markerLength: 4.5,
    piecesPerMarker: 3,
    markerEfficiencyPercent: 85,
    approvedConsumptionPerPc: 1.6,
    allowanceAlreadyIncluded: false,
    shrinkagePercent: 3,
    wastagePercent: 4,
    existingStockQty: 2000,
    unitPrice: 280,
    fabricUnit: 'yds',
  });
  assert.equal(withAllowance.totalGrossRequirement, 8560);
  assert.equal(withAllowance.additionalPurchaseQty, 6560);
});

test('evaluateProductionEntry rejects defects exceeding actual qty and calculates efficiency', () => {
  const invalid = evaluateProductionEntry({
    targetQty: 500,
    actualQty: 400,
    rejectQty: 300,
    alterQty: 150,
    reworkQty: 0,
  });
  assert.equal(invalid.valid, false);

  const valid = evaluateProductionEntry({
    targetQty: 500,
    actualQty: 480,
    rejectQty: 10,
    alterQty: 20,
    reworkQty: 15,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.goodQty, 450);
  assert.equal(valid.efficiencyPercent, 90);
});

test('computeNewStockBalance blocks negative inventory outflows', () => {
  const blocked = computeNewStockBalance(100, 'ISSUE', 150);
  assert.equal(blocked.valid, false);
  assert.equal(blocked.balanceAfter, 100);

  const allowed = computeNewStockBalance(100, 'ISSUE', 40);
  assert.equal(allowed.valid, true);
  assert.equal(allowed.balanceAfter, 60);

  const grn = computeNewStockBalance(60, 'GRN', 240);
  assert.equal(grn.valid, true);
  assert.equal(grn.balanceAfter, 300);
});

test('validateDoubleEntryJournal requires equal positive debits and credits', () => {
  const unbalanced = validateDoubleEntryJournal([
    { accountId: '1', accountName: 'Cash', debit: 5000, credit: 0 },
    { accountId: '2', accountName: 'Sales', debit: 0, credit: 4500 },
  ]);
  assert.equal(unbalanced.balanced, false);
  assert.equal(unbalanced.difference, 500);

  const balanced = validateDoubleEntryJournal([
    { accountId: '1', accountName: 'Cash', debit: 5000, credit: 0 },
    { accountId: '2', accountName: 'Sales', debit: 0, credit: 5000 },
  ]);
  assert.equal(balanced.balanced, true);
  assert.equal(balanced.difference, 0);
});

test('calculateCartonCBM and calculateMonthlyPayroll and calculateDefectPercent', () => {
  // 60x40x40cm * 100 cartons = 9.6 CBM
  assert.equal(calculateCartonCBM(60, 40, 40, 100), 9.6);
  const pay = calculateMonthlyPayroll({
    basicSalary: 10400,
    houseRentAllowance: 5200,
    medicalAllowance: 750,
    transportAllowance: 450,
    foodAllowance: 1250,
    workingDays: 26,
    absentDays: 1,
    overtimeHours: 10,
    overtimeMultiplier: 2,
    bonus: 0,
    advanceDeduction: 500,
    otherDeduction: 0,
  });
  // hourly basic = 10400 / 208 = 50; OT = 50 * 2 * 10 = 1000; absent = 400
  assert.equal(pay.grossSalary, 18050);
  assert.equal(pay.overtimeAmount, 1000);
  assert.equal(pay.absentDeduction, 400);
  assert.equal(pay.netPayable, 18150);

  assert.equal(calculateDefectPercent(0, 4, 6, 200), 5);
});

import {
  buildPaymentIdempotencyKey,
  buildPayrollAccrualJournal,
  calculateAdvancedPayroll,
  calculateAssetDepreciation,
  canAdvancePayrollStage,
  isDuplicateActivePayment,
  maskAccountNumber,
  reconcileBankConfirmations,
} from './erpCalculations';

test('calculateAdvancedPayroll handles bonuses, leave/holiday pay, loan & advance deductions', () => {
  const fullAtt = calculateAdvancedPayroll({
    basicSalary: 10400,
    houseRentAllowance: 5200,
    medicalAllowance: 750,
    transportAllowance: 450,
    foodAllowance: 1250,
    workingDays: 26,
    absentDays: 0,
    leaveDays: 2,
    holidayDays: 1,
    overtimeHours: 12,
    overtimeMultiplier: 2,
    festivalBonus: 5000,
    attendanceBonus: 1000,
    loanDeduction: 1500,
    advanceDeduction: 500,
    otherDeduction: 200,
  });
  // hourly basic = 50, OT = 1200, totalBonus = 6000 (0 absent qualifies for attendance bonus)
  assert.equal(fullAtt.presentDays, 23);
  assert.equal(fullAtt.grossSalary, 18050);
  assert.equal(fullAtt.overtimeAmount, 1200);
  assert.equal(fullAtt.totalBonus, 6000);
  assert.equal(fullAtt.absentDeduction, 0);
  assert.equal(fullAtt.leaveHolidayPay, 1200);
  assert.equal(fullAtt.totalEarnings, 25250);
  assert.equal(fullAtt.totalDeductions, 2200);
  assert.equal(fullAtt.netPayable, 23050);

  // Absent > 0 disqualifies attendance bonus
  const withAbsent = calculateAdvancedPayroll({
    basicSalary: 10400,
    houseRentAllowance: 5200,
    medicalAllowance: 750,
    transportAllowance: 450,
    foodAllowance: 1250,
    workingDays: 26,
    absentDays: 1,
    leaveDays: 0,
    holidayDays: 0,
    overtimeHours: 0,
    overtimeMultiplier: 2,
    festivalBonus: 0,
    attendanceBonus: 1000,
    loanDeduction: 0,
    advanceDeduction: 0,
    otherDeduction: 0,
  });
  assert.equal(withAbsent.totalBonus, 0);
  assert.equal(withAbsent.absentDeduction, 400);
});

test('maskAccountNumber hides account digits for unauthorized users', () => {
  assert.equal(maskAccountNumber('1102458899412', false), '•••••••••9412');
  assert.equal(maskAccountNumber('1102458899412', true), '1102458899412');
  assert.equal(maskAccountNumber('1234', false), '••••');
});

test('canAdvancePayrollStage enforces 7-stage sequence, roles, limits, and MFA gate', () => {
  const jump = canAdvancePayrollStage({
    currentStage: 'HR Preparation',
    targetStage: 'Owner Approval',
    role: 'Factory Owner',
    amountBdt: 10000,
  });
  assert.equal(jump.allowed, false);

  const wrongRole = canAdvancePayrollStage({
    currentStage: 'Accounts Verification',
    targetStage: 'Owner Approval',
    role: 'HR Manager',
    amountBdt: 10000,
  });
  assert.equal(wrongRole.allowed, false);

  const overLimit = canAdvancePayrollStage({
    currentStage: 'HR Preparation',
    targetStage: 'HR Verification',
    role: 'HR Manager',
    amountBdt: 500000,
    hrLimitBdt: 200000,
  });
  assert.equal(overLimit.allowed, false);

  const ownerStep = canAdvancePayrollStage({
    currentStage: 'Accounts Verification',
    targetStage: 'Owner Approval',
    role: 'Factory Owner',
    amountBdt: 500000,
  });
  assert.equal(ownerStep.allowed, true);
  assert.equal(ownerStep.requiresMfa, true);
});

test('isDuplicateActivePayment prevents duplicate payout except retrying Failed/Reversed', () => {
  const key = buildPaymentIdempotencyKey('emp-1', '2026-12');
  assert.equal(isDuplicateActivePayment([{ idempotencyKey: key, status: 'Paid' }], key), true);
  assert.equal(isDuplicateActivePayment([{ idempotencyKey: key, status: 'File Exported' }], key), true);
  assert.equal(isDuplicateActivePayment([{ idempotencyKey: key, status: 'Failed' }], key), false);
  assert.equal(isDuplicateActivePayment([{ idempotencyKey: key, status: 'Reversed' }], key), false);
});

test('reconcileBankConfirmations requires verified bankTransactionId before marking Paid', () => {
  const txs = [
    { id: 't1', paymentRef: 'SAL-001', status: 'File Exported', amount: 20000 },
    { id: 't2', paymentRef: 'SAL-002', status: 'File Exported', amount: 15000 },
    { id: 't3', paymentRef: 'SAL-003', status: 'File Exported', amount: 18000 },
  ];
  const res = reconcileBankConfirmations(txs, [
    { paymentRef: 'SAL-001', bankTransactionId: '', status: 'SUCCESS' }, // missing bank txn id -> ignored!
    { paymentRef: 'SAL-002', bankTransactionId: 'DBBL-TX-991', status: 'SUCCESS' }, // paid!
    { paymentRef: 'SAL-003', bankTransactionId: '', status: 'FAILED', failureReason: 'Invalid account' }, // failed!
  ]);
  assert.deepEqual(res.matchedPaidIds, ['t2']);
  assert.deepEqual(res.matchedFailedIds, ['t3']);
  assert.equal(res.ignoredRows.length, 1);
  assert.equal(res.ignoredRows[0].paymentRef, 'SAL-001');
});

test('calculateAssetDepreciation and buildPayrollAccrualJournal stay balanced and accurate', () => {
  const sl = calculateAssetDepreciation({
    purchaseCostBdt: 1000000,
    salvageValueBdt: 100000,
    usefulLifeYears: 9,
    method: 'Straight-Line',
    elapsedYears: 3,
  });
  assert.equal(sl.annualDepreciation, 100000);
  assert.equal(sl.accumulatedDepreciation, 300000);
  assert.equal(sl.bookValue, 700000);

  const lines = buildPayrollAccrualJournal({
    grossSalaryPlusOtBonus: 50000,
    absentDeduction: 2000,
    loanDeduction: 3000,
    advanceDeduction: 1000,
    otherDeduction: 0,
    salaryExpenseAccountId: 'acc-5020',
    salaryExpenseAccountName: 'Salary Expense',
    salaryPayableAccountId: 'acc-2020',
    salaryPayableAccountName: 'Salary Payable',
    loanReceivableAccountId: 'acc-1210',
    loanReceivableAccountName: 'Employee Loan Receivable',
    advanceSalaryAccountId: 'acc-1220',
    advanceSalaryAccountName: 'Advance Salary',
  });
  const check = validateDoubleEntryJournal(lines);
  assert.equal(check.balanced, true);
  assert.equal(check.totalDebit, 48000);
  assert.equal(check.totalCredit, 48000);
});
