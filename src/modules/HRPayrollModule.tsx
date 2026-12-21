import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Lock,
  Plus,
  Printer,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useERP } from '../context/ERPContext';
import {
  inputCls,
  KpiCard,
  labelCls,
  Modal,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  StatusText,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';
import { MfaChallengeModal } from '../components/ui/MfaChallengeModal';
import {
  calculateAdvancedPayroll,
  canAdvancePayrollStage,
  exportToCSV,
  maskAccountNumber,
} from '../utils/erpCalculations';
import {
  EmployeeBankAccount,
  PAYROLL_WORKFLOW_STAGES,
  PayrollRecord,
  PayrollWorkflowStage,
} from '../types/erp';

export function HRPayrollModule() {
  const {
    state,
    fmt,
    addEmployee,
    markAttendance,
    generatePayrollForEmployee,
    advancePayrollStage,
    togglePayrollLock,
    postPayrollToAccounting,
    upsertBankAccount,
    verifyBankAccount,
    addLoan,
    updateLeaveStatus,
    addNotice,
    notify,
  } = useERP();

  const [tab, setTab] = useState<'employees' | 'attendance' | 'payroll' | 'banks' | 'loans' | 'leaves'>('employees');
  const [empModal, setEmpModal] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [slipRecord, setSlipRecord] = useState<PayrollRecord | null>(null);
  const [bankModal, setBankModal] = useState(false);
  const [loanModal, setLoanModal] = useState(false);
  const [noticeModal, setNoticeModal] = useState(false);

  // MFA challenge state for sensitive payroll workflow approvals
  const [pendingMfa, setPendingMfa] = useState<{
    payroll: PayrollRecord;
    targetStage: PayrollWorkflowStage;
  } | null>(null);

  const [empForm, setEmpForm] = useState({
    factoryId: state.factories[0]?.id || 'fac-ashulia-1',
    empCode: '',
    name: '',
    phone: '',
    department: 'Sewing',
    designation: 'Sewing Operator',
    joiningDate: '2026-12-21',
    status: 'Active' as 'Active' | 'On Leave' | 'Resigned',
    basicSalary: 9500,
    houseRentAllowance: 4750,
    medicalAllowance: 750,
    transportAllowance: 450,
    foodAllowance: 1250,
    paymentMethod: 'Bank' as 'Bank' | 'bKash' | 'Cash',
    shift: 'Day Shift' as 'Day Shift' | 'Night Shift' | 'General',
  });

  // Advanced payroll generator form
  const [payForm, setPayForm] = useState({
    employeeId: state.employees[0]?.id || '',
    month: '2026-12',
    orderCode: state.orders[0]?.orderCode || '',
    absentDays: 0,
    leaveDays: 1,
    holidayDays: 1,
    overtimeHours: 16,
    festivalBonus: 0,
    attendanceBonus: state.company.attendanceBonusAmount ?? 500,
    loanDeduction: 0,
    advanceDeduction: 0,
    otherDeduction: 0,
  });

  // Bank account form
  const [bankForm, setBankForm] = useState({
    employeeId: state.employees[0]?.id || '',
    bankName: state.company.defaultBankName || 'Dutch-Bangla Bank PLC',
    accountHolderName: '',
    accountNumber: '',
    branchName: 'Ashulia Branch',
    routingNumber: '090261724',
    paymentMethod: 'Bank' as EmployeeBankAccount['paymentMethod'],
  });

  // Loan form
  const [loanForm, setLoanForm] = useState({
    employeeId: state.employees[0]?.id || '',
    type: 'Loan' as 'Loan' | 'Advance',
    principalAmount: 10000,
    monthlyInstallment: 2000,
    reason: 'Personal emergency support',
  });

  // Notice form
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    body: '',
    category: 'Payroll' as 'HR' | 'Holiday' | 'Payroll' | 'Safety' | 'General',
  });

  const canViewPayroll = ['Super Admin', 'Factory Owner', 'General Manager', 'HR Manager', 'Accounts Manager'].includes(state.currentRole);
  const canViewFullAccount = ['Super Admin', 'Factory Owner', 'Accounts Manager'].includes(state.currentRole);

  const presentToday = state.attendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const totalPayrollNet = state.payroll.reduce((s, p) => s + p.netPayable, 0);
  const totalPaid = state.payroll.filter((p) => p.status === 'Paid').reduce((s, p) => s + p.netPayable, 0);
  const totalFailed = state.payroll.filter((p) => p.status === 'Failed').length;

  const selectedPayEmp = useMemo(
    () => state.employees.find((e) => e.id === payForm.employeeId) || state.employees[0],
    [payForm.employeeId, state.employees]
  );

  const payPreview = useMemo(() => {
    if (!selectedPayEmp) return null;
    return calculateAdvancedPayroll({
      basicSalary: selectedPayEmp.basicSalary,
      houseRentAllowance: selectedPayEmp.houseRentAllowance,
      medicalAllowance: selectedPayEmp.medicalAllowance,
      transportAllowance: selectedPayEmp.transportAllowance,
      foodAllowance: selectedPayEmp.foodAllowance,
      workingDays: state.company.workingDaysPerMonth,
      absentDays: payForm.absentDays,
      leaveDays: payForm.leaveDays,
      holidayDays: payForm.holidayDays,
      overtimeHours: payForm.overtimeHours,
      overtimeMultiplier: state.company.overtimeMultiplier,
      festivalBonus: payForm.festivalBonus,
      attendanceBonus: payForm.attendanceBonus,
      loanDeduction: payForm.loanDeduction,
      advanceDeduction: payForm.advanceDeduction,
      otherDeduction: payForm.otherDeduction,
    });
  }, [payForm, selectedPayEmp, state.company.overtimeMultiplier, state.company.workingDaysPerMonth]);

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empForm.empCode.trim() || !empForm.name.trim()) {
      notify('Employee ID and Name are required.', 'error');
      return;
    }
    addEmployee(empForm);
    setEmpModal(false);
    setEmpForm((p) => ({ ...p, empCode: '', name: '', phone: '' }));
  };

  const handleRunAdvancedPayroll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayEmp || !payPreview) return;
    generatePayrollForEmployee({
      factoryId: selectedPayEmp.factoryId,
      month: payForm.month,
      employeeId: selectedPayEmp.id,
      empCode: selectedPayEmp.empCode,
      employeeName: selectedPayEmp.name,
      department: selectedPayEmp.department,
      orderCode: payForm.orderCode || undefined,
      basicSalary: selectedPayEmp.basicSalary,
      allowancesTotal: payPreview.allowancesTotal,
      grossSalary: payPreview.grossSalary,
      presentDays: payPreview.presentDays,
      absentDays: payForm.absentDays,
      leaveDays: payForm.leaveDays,
      holidayDays: payForm.holidayDays,
      absentDeduction: payPreview.absentDeduction,
      leaveHolidayPay: payPreview.leaveHolidayPay,
      overtimeHours: payForm.overtimeHours,
      overtimeAmount: payPreview.overtimeAmount,
      festivalBonus: payForm.festivalBonus,
      attendanceBonus: payForm.absentDays === 0 ? payForm.attendanceBonus : 0,
      bonus: payPreview.totalBonus,
      loanDeduction: payForm.loanDeduction,
      advanceDeduction: payForm.advanceDeduction,
      otherDeduction: payForm.otherDeduction,
      totalEarnings: payPreview.totalEarnings,
      totalDeductions: payPreview.totalDeductions,
      netPayable: payPreview.netPayable,
      status: 'Pending',
      workflowStage: 'HR Preparation',
      paymentMethod: selectedPayEmp.paymentMethod,
    });
    setPayModal(false);
    setTab('payroll');
  };

  const handleQuickGenerate = (empId: string) => {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;
    const activeLoan = state.loans.find((l) => l.employeeId === emp.id && l.status === 'Active');
    setPayForm((p) => ({
      ...p,
      employeeId: emp.id,
      loanDeduction: activeLoan?.type === 'Loan' ? activeLoan.monthlyInstallment : 0,
      advanceDeduction: activeLoan?.type === 'Advance' ? activeLoan.monthlyInstallment : 0,
    }));
    setPayModal(true);
  };

  const handleAdvanceStageClick = (rec: PayrollRecord) => {
    const current = rec.workflowStage || 'HR Preparation';
    const idx = PAYROLL_WORKFLOW_STAGES.indexOf(current);
    const next = PAYROLL_WORKFLOW_STAGES[idx + 1];
    if (!next) return;
    const check = canAdvancePayrollStage({
      currentStage: current,
      targetStage: next,
      role: state.currentRole,
      amountBdt: rec.netPayable,
      hrLimitBdt: state.company.hrVerifyLimitBdt,
      accountsLimitBdt: state.company.accountsVerifyLimitBdt,
      ownerLimitBdt: state.company.ownerApprovalLimitBdt,
    });
    if (!check.allowed) {
      notify(check.reason || 'Stage transition not allowed.', 'error');
      return;
    }
    if (check.requiresMfa && state.company.mfaRequiredForApprovals !== false) {
      setPendingMfa({ payroll: rec, targetStage: next });
      return;
    }
    const res = advancePayrollStage(rec.id, next);
    if (!res.ok) notify(res.error || 'Could not advance stage.', 'error');
  };

  const handleSaveBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = state.employees.find((em) => em.id === bankForm.employeeId);
    if (!emp) return;
    upsertBankAccount({
      factoryId: emp.factoryId,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      bankName: bankForm.bankName.trim(),
      accountHolderName: bankForm.accountHolderName.trim() || emp.name,
      accountNumber: bankForm.accountNumber.trim(),
      branchName: bankForm.branchName.trim(),
      routingNumber: bankForm.routingNumber.trim(),
      paymentMethod: bankForm.paymentMethod,
      verificationStatus: 'Pending',
    });
    setBankModal(false);
    setBankForm((p) => ({ ...p, accountNumber: '', accountHolderName: '' }));
  };

  const handleSaveLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = state.employees.find((em) => em.id === loanForm.employeeId);
    if (!emp) return;
    addLoan({
      factoryId: emp.factoryId,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      type: loanForm.type,
      principalAmount: loanForm.principalAmount,
      monthlyInstallment: loanForm.monthlyInstallment,
      paidAmount: 0,
      remainingBalance: loanForm.principalAmount,
      disburseDate: new Date().toISOString().slice(0, 10),
      status: 'Active',
      reason: loanForm.reason.trim(),
    });
    setLoanModal(false);
  };

  const handleSaveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.title.trim()) return;
    addNotice({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      title: noticeForm.title.trim(),
      body: noticeForm.body.trim(),
      category: noticeForm.category,
      postedBy: state.currentRole,
    });
    setNoticeModal(false);
    setNoticeForm({ title: '', body: '', category: 'Payroll' });
  };

  return (
    <div>
      <PageHeader
        title="HR, Attendance & Advanced Payroll"
        subtitle="Employee registry, attendance, 7-stage payroll approval workflow, masked bank accounts, loans & advances, leave approvals, and Bangladesh labor-law OT rules."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Sheet
            </button>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'payroll-sheet.csv',
                  ['Month', 'Emp Code', 'Name', 'Dept', 'Gross (BDT)', 'OT Hrs', 'OT Amt', 'Bonus', 'Deductions', 'Net Payable', 'Stage', 'Status'],
                  state.payroll.map((p) => [
                    p.month,
                    p.empCode,
                    p.employeeName,
                    p.department,
                    p.grossSalary,
                    p.overtimeHours,
                    p.overtimeAmount,
                    p.bonus,
                    (p.absentDeduction || 0) + (p.loanDeduction || 0) + p.advanceDeduction + p.otherDeduction,
                    p.netPayable,
                    p.workflowStage || 'HR Preparation',
                    p.status,
                  ])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={secondaryBtnCls} onClick={() => setPayModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              Run Payroll
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setEmpModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              Register Employee
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total Employees" value={state.employees.length} meta={`${presentToday} present today`} />
        <KpiCard
          label="Monthly Net Payroll"
          value={canViewPayroll ? fmt(totalPayrollNet, 'BDT') : 'Restricted'}
          meta={canViewPayroll ? `${state.payroll.length} payroll sheets` : `Hidden for ${state.currentRole}`}
          tone={canViewPayroll ? 'neutral' : 'warning'}
        />
        <KpiCard
          label="Confirmed Paid Salary"
          value={canViewPayroll ? fmt(totalPaid, 'BDT') : 'Restricted'}
          meta={`${totalFailed} failed payout(s)`}
          tone={totalFailed > 0 ? 'danger' : 'positive'}
        />
        <KpiCard
          label="OT Rate Rule"
          value={`${state.company.overtimeMultiplier}× Basic/208`}
          meta={`Att. bonus ৳${state.company.attendanceBonusAmount ?? 500} · ${state.company.workingDaysPerMonth}d/mo`}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        {([
          ['employees', 'Employees'],
          ['attendance', 'Daily Attendance'],
          ['payroll', 'Payroll & 7-Stage Flow'],
          ['banks', `Bank Accounts (${state.bankAccounts.length})`],
          ['loans', `Loans & Advances (${state.loans.length})`],
          ['leaves', `Leaves & Notices (${state.leaveRequests.filter((l) => l.status === 'Pending').length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === key ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'employees' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Emp ID</th>
                <th className={tableThCls}>Name / Contact</th>
                <th className={tableThCls}>Dept / Designation</th>
                <th className={tableThCls}>Joining</th>
                <th className={tableThCls}>Gross Salary</th>
                <th className={tableThCls}>Method</th>
                <th className={tableThCls}>Status</th>
                <th className={tableThCls}>Payroll</th>
              </tr>
            </thead>
            <tbody>
              {state.employees.map((e) => {
                const gross = e.basicSalary + e.houseRentAllowance + e.medicalAllowance + e.transportAllowance + e.foodAllowance;
                return (
                  <tr key={e.id}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{e.empCode}</td>
                    <td className={tableTdCls}>
                      <div className="font-semibold text-slate-900 dark:text-white">{e.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{e.phone}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{e.department}</div>
                      <div className="text-[11px] text-slate-500">{e.designation}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono`}>{e.joiningDate}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>
                      {canViewPayroll ? fmt(gross, 'BDT') : 'Restricted'}
                    </td>
                    <td className={tableTdCls}>{e.paymentMethod}</td>
                    <td className={tableTdCls}><StatusText status={e.status} /></td>
                    <td className={tableTdCls}>
                      {canViewPayroll && (
                        <button
                          type="button"
                          onClick={() => handleQuickGenerate(e.id)}
                          className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Generate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Emp ID</th>
                <th className={tableThCls}>Name</th>
                <th className={tableThCls}>Department</th>
                <th className={tableThCls}>In / Out</th>
                <th className={tableThCls}>OT Hrs</th>
                <th className={tableThCls}>Status</th>
                <th className={tableThCls}>Quick Mark (2026-12-21)</th>
              </tr>
            </thead>
            <tbody>
              {state.employees.map((emp) => {
                const rec = state.attendance.find((a) => a.employeeId === emp.id && a.date === '2026-12-21');
                return (
                  <tr key={emp.id}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{emp.empCode}</td>
                    <td className={tableTdCls}>{emp.name}</td>
                    <td className={tableTdCls}>{emp.department}</td>
                    <td className={`${tableTdCls} font-mono`}>{rec ? `${rec.inTime} / ${rec.outTime}` : '—'}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{rec?.overtimeHours ?? 0}h</td>
                    <td className={tableTdCls}><StatusText status={rec?.status || 'Absent'} /></td>
                    <td className={tableTdCls}>
                      <div className="flex gap-1.5">
                        {(['Present', 'Late', 'Absent', 'Leave'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              markAttendance({
                                factoryId: emp.factoryId,
                                employeeId: emp.id,
                                empCode: emp.empCode,
                                employeeName: emp.name,
                                department: emp.department,
                                date: '2026-12-21',
                                status: st,
                                overtimeHours: st === 'Present' ? 2 : 0,
                                inTime: st === 'Present' ? '07:58' : st === 'Late' ? '08:30' : '-',
                                outTime: st === 'Present' ? '19:00' : st === 'Late' ? '18:00' : '-',
                              })
                            }
                            className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payroll' && (
        !canViewPayroll ? (
          <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-6 text-sm text-amber-900 dark:text-amber-200">
            Salary and payroll sheets are restricted to Factory Owner, Super Admin, General Manager, HR Manager, and Accounts Manager roles. Switch role in Settings to inspect payroll.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5 text-[11px] text-slate-600 dark:text-slate-300">
              <strong>7-Stage Workflow:</strong> {PAYROLL_WORKFLOW_STAGES.join(' → ')}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className={tableThCls}>Month / Order</th>
                    <th className={tableThCls}>Employee</th>
                    <th className={tableThCls}>Gross / OT / Bonus</th>
                    <th className={tableThCls}>Deductions</th>
                    <th className={tableThCls}>Net Payable</th>
                    <th className={tableThCls}>Workflow Stage</th>
                    <th className={tableThCls}>Status</th>
                    <th className={tableThCls}>Controls</th>
                  </tr>
                </thead>
                <tbody>
                  {state.payroll.map((p) => {
                    const currentStage = p.workflowStage || 'HR Preparation';
                    const stageIdx = PAYROLL_WORKFLOW_STAGES.indexOf(currentStage);
                    const nextStage = PAYROLL_WORKFLOW_STAGES[stageIdx + 1];
                    const totalDed =
                      (p.absentDeduction || 0) +
                      (p.loanDeduction || 0) +
                      p.advanceDeduction +
                      p.otherDeduction;
                    return (
                      <tr key={p.id}>
                        <td className={tableTdCls}>
                          <div className="font-mono font-semibold">{p.month}</div>
                          <div className="font-mono text-[11px] text-slate-500">{p.orderCode || 'General'}</div>
                        </td>
                        <td className={tableTdCls}>
                          <div className="font-semibold flex items-center gap-1">
                            {p.employeeName}
                            {p.locked && <span title="Locked"><Lock className="h-3 w-3 text-slate-400" /></span>}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">{p.empCode} · {p.department}</div>
                        </td>
                        <td className={`${tableTdCls} font-mono text-[11px]`}>
                          <div>G: {fmt(p.grossSalary)}</div>
                          <div className="text-slate-500">OT: {p.overtimeHours}h ({fmt(p.overtimeAmount)}) · B: {fmt(p.bonus)}</div>
                        </td>
                        <td className={`${tableTdCls} font-mono`}>{fmt(totalDed)}</td>
                        <td className={`${tableTdCls} font-mono font-bold`}>{fmt(p.netPayable)}</td>
                        <td className={tableTdCls}>
                          <div className="text-[11px] font-semibold text-navy-900 dark:text-sky-300">
                            {stageIdx + 1}/7 · {currentStage}
                          </div>
                          {p.accountingVoucherNo && (
                            <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                              GL: {p.accountingVoucherNo}
                            </div>
                          )}
                        </td>
                        <td className={tableTdCls}><StatusText status={p.status} /></td>
                        <td className={tableTdCls}>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSlipRecord(p)}
                              className="rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Slip
                            </button>
                            {nextStage && !p.locked && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceStageClick(p)}
                                className="inline-flex items-center gap-1 rounded bg-navy-800 dark:bg-sky-600 px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                              >
                                {(nextStage === 'Owner Approval' || nextStage === 'Bank Payment Authorization') && (
                                  <ShieldCheck className="h-3 w-3" />
                                )}
                                Next
                              </button>
                            )}
                            {!p.accountingPosted && (p.status === 'Approved' || p.status === 'Paid') && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = postPayrollToAccounting(p.id);
                                  if (!res.ok) notify(res.error || 'Posting failed.', 'error');
                                }}
                                className="inline-flex items-center gap-1 rounded border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer"
                              >
                                <BookOpen className="h-3 w-3" />
                                Post GL
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={p.locked ? 'Unlock payroll' : 'Lock payroll'}
                              onClick={() => {
                                const res = togglePayrollLock(p.id);
                                if (!res.ok) notify(res.error || 'Action denied.', 'error');
                              }}
                              className="rounded border border-slate-300 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {p.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'banks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {canViewFullAccount
                ? `Showing full bank account numbers for authorized role (${state.currentRole}).`
                : `Bank account numbers are masked for ${state.currentRole}.`}
            </div>
            <button type="button" className={primaryBtnCls} onClick={() => setBankModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Bank Account
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Employee</th>
                  <th className={tableThCls}>Bank / Branch</th>
                  <th className={tableThCls}>Account Holder</th>
                  <th className={tableThCls}>Account Number</th>
                  <th className={tableThCls}>Routing</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Action</th>
                </tr>
              </thead>
              <tbody>
                {state.bankAccounts.map((b) => (
                  <tr key={b.id}>
                    <td className={tableTdCls}>
                      <div className="font-semibold">{b.employeeName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{b.empCode} · {b.paymentMethod}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{b.bankName}</div>
                      <div className="text-[11px] text-slate-500">{b.branchName}</div>
                    </td>
                    <td className={tableTdCls}>{b.accountHolderName}</td>
                    <td className={`${tableTdCls} font-mono font-semibold`}>
                      {maskAccountNumber(b.accountNumber, canViewFullAccount)}
                    </td>
                    <td className={`${tableTdCls} font-mono`}>{b.routingNumber}</td>
                    <td className={tableTdCls}><StatusText status={b.verificationStatus} /></td>
                    <td className={tableTdCls}>
                      {b.verificationStatus !== 'Verified' && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => verifyBankAccount(b.id, 'Verified')}
                            className="rounded border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => verifyBankAccount(b.id, 'Rejected')}
                            className="rounded border border-rose-300 dark:border-rose-800 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'loans' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" className={primaryBtnCls} onClick={() => setLoanModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Record Loan / Advance
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Employee</th>
                  <th className={tableThCls}>Type</th>
                  <th className={tableThCls}>Principal</th>
                  <th className={tableThCls}>Monthly Installment</th>
                  <th className={tableThCls}>Remaining</th>
                  <th className={tableThCls}>Reason</th>
                  <th className={tableThCls}>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.loans.map((l) => (
                  <tr key={l.id}>
                    <td className={tableTdCls}>
                      <div className="font-semibold">{l.employeeName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{l.empCode} · {l.disburseDate}</div>
                    </td>
                    <td className={tableTdCls}>{l.type}</td>
                    <td className={`${tableTdCls} font-mono`}>{fmt(l.principalAmount)}</td>
                    <td className={`${tableTdCls} font-mono`}>{fmt(l.monthlyInstallment)}</td>
                    <td className={`${tableTdCls} font-mono font-semibold text-amber-700 dark:text-amber-400`}>{fmt(l.remainingBalance)}</td>
                    <td className={tableTdCls}>{l.reason}</td>
                    <td className={tableTdCls}><StatusText status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'leaves' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
              Leave Requests
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Employee</th>
                  <th className={tableThCls}>Type / Dates</th>
                  <th className={tableThCls}>Days</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Action</th>
                </tr>
              </thead>
              <tbody>
                {state.leaveRequests.map((l) => (
                  <tr key={l.id}>
                    <td className={tableTdCls}>
                      <div className="font-semibold">{l.employeeName}</div>
                      <div className="text-[11px] text-slate-500">{l.reason}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{l.leaveType}</div>
                      <div className="font-mono text-[11px] text-slate-500">{l.fromDate} → {l.toDate}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono`}>{l.days}</td>
                    <td className={tableTdCls}><StatusText status={l.status} /></td>
                    <td className={tableTdCls}>
                      {l.status === 'Pending' && (
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => updateLeaveStatus(l.id, 'Approved')} className="rounded bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer">Approve</button>
                          <button type="button" onClick={() => updateLeaveStatus(l.id, 'Rejected')} className="rounded border border-rose-300 px-2 py-0.5 text-[11px] font-semibold text-rose-700 cursor-pointer">Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-sm font-semibold">Notice Board</span>
              <button type="button" className={secondaryBtnCls} onClick={() => setNoticeModal(true)}>
                <Plus className="h-3.5 w-3.5" /> Publish Notice
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {state.notices.map((n) => (
                <div key={n.id} className="py-2.5">
                  <div className="flex justify-between font-semibold"><span>{n.title}</span><span className="font-mono text-slate-400">{n.postedAt}</span></div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Register Employee Modal */}
      <Modal open={empModal} title="Register New Employee" onClose={() => setEmpModal(false)}>
        <form onSubmit={handleAddEmployee} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={labelCls} htmlFor="emp-code">Employee ID *</label><input id="emp-code" className={inputCls} value={empForm.empCode} onChange={(e) => setEmpForm({ ...empForm, empCode: e.target.value })} placeholder="EMP-2150" required /></div>
          <div><label className={labelCls} htmlFor="emp-name">Full Name *</label><input id="emp-name" className={inputCls} value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} required /></div>
          <div><label className={labelCls} htmlFor="emp-dept">Department</label><input id="emp-dept" className={inputCls} value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="emp-desig">Designation</label><input id="emp-desig" className={inputCls} value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="emp-phone">Contact Number</label><input id="emp-phone" className={inputCls} value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="emp-basic">Basic Salary (BDT)</label><input id="emp-basic" type="number" min={0} className={inputCls} value={empForm.basicSalary} onChange={(e) => setEmpForm({ ...empForm, basicSalary: Number(e.target.value), houseRentAllowance: Math.round(Number(e.target.value) * 0.5) })} /></div>
          <div>
            <label className={labelCls} htmlFor="emp-method">Payment Method</label>
            <select id="emp-method" className={inputCls} value={empForm.paymentMethod} onChange={(e) => setEmpForm({ ...empForm, paymentMethod: e.target.value as 'Bank' | 'bKash' | 'Cash' })}>
              <option value="Bank">Bank</option><option value="bKash">bKash</option><option value="Cash">Cash</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="emp-shift">Shift</label>
            <select id="emp-shift" className={inputCls} value={empForm.shift} onChange={(e) => setEmpForm({ ...empForm, shift: e.target.value as typeof empForm.shift })}>
              <option value="Day Shift">Day Shift</option><option value="Night Shift">Night Shift</option><option value="General">General</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setEmpModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Register Employee</button>
          </div>
        </form>
      </Modal>

      {/* Run Advanced Payroll Modal */}
      <Modal open={payModal} title="Run Advanced Monthly Payroll" onClose={() => setPayModal(false)}>
        <form onSubmit={handleRunAdvancedPayroll} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls} htmlFor="py-emp">Employee</label>
              <select id="py-emp" className={inputCls} value={payForm.employeeId} onChange={(e) => setPayForm({ ...payForm, employeeId: e.target.value })}>
                {state.employees.map((e) => <option key={e.id} value={e.id}>{e.empCode} — {e.name}</option>)}
              </select>
            </div>
            <div><label className={labelCls} htmlFor="py-mo">Month</label><input id="py-mo" type="month" className={inputCls} value={payForm.month} onChange={(e) => setPayForm({ ...payForm, month: e.target.value })} /></div>
            <div>
              <label className={labelCls} htmlFor="py-ord">Order Labor Allocation</label>
              <select id="py-ord" className={inputCls} value={payForm.orderCode} onChange={(e) => setPayForm({ ...payForm, orderCode: e.target.value })}>
                <option value="">General Overhead</option>
                {state.orders.map((o) => <option key={o.id} value={o.orderCode}>{o.orderCode}</option>)}
              </select>
            </div>
            <div><label className={labelCls} htmlFor="py-abs">Absent Days</label><input id="py-abs" type="number" min={0} className={inputCls} value={payForm.absentDays} onChange={(e) => setPayForm({ ...payForm, absentDays: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-lv">Paid Leave Days</label><input id="py-lv" type="number" min={0} className={inputCls} value={payForm.leaveDays} onChange={(e) => setPayForm({ ...payForm, leaveDays: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-ot">Approved OT Hours</label><input id="py-ot" type="number" min={0} className={inputCls} value={payForm.overtimeHours} onChange={(e) => setPayForm({ ...payForm, overtimeHours: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-fb">Festival Bonus (৳)</label><input id="py-fb" type="number" min={0} className={inputCls} value={payForm.festivalBonus} onChange={(e) => setPayForm({ ...payForm, festivalBonus: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-ab">Attendance Bonus (৳)</label><input id="py-ab" type="number" min={0} className={inputCls} value={payForm.attendanceBonus} onChange={(e) => setPayForm({ ...payForm, attendanceBonus: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-ln">Loan Deduction (৳)</label><input id="py-ln" type="number" min={0} className={inputCls} value={payForm.loanDeduction} onChange={(e) => setPayForm({ ...payForm, loanDeduction: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-adv">Advance Deduction (৳)</label><input id="py-adv" type="number" min={0} className={inputCls} value={payForm.advanceDeduction} onChange={(e) => setPayForm({ ...payForm, advanceDeduction: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="py-oth">Other Deduction (৳)</label><input id="py-oth" type="number" min={0} className={inputCls} value={payForm.otherDeduction} onChange={(e) => setPayForm({ ...payForm, otherDeduction: Number(e.target.value) })} /></div>
          </div>

          {payPreview && (
            <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div><span className="text-slate-500">Gross:</span> <strong className="font-mono">{fmt(payPreview.grossSalary)}</strong></div>
              <div><span className="text-slate-500">OT Pay:</span> <strong className="font-mono">{fmt(payPreview.overtimeAmount)}</strong></div>
              <div><span className="text-slate-500">Deductions:</span> <strong className="font-mono text-rose-700 dark:text-rose-400">{fmt(payPreview.totalDeductions)}</strong></div>
              <div><span className="text-slate-500">Net Payable:</span> <strong className="font-mono text-emerald-700 dark:text-emerald-400">{fmt(payPreview.netPayable)}</strong></div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setPayModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Generate Payroll Entry</button>
          </div>
        </form>
      </Modal>

      {/* Printable Salary Slip Modal */}
      <Modal open={Boolean(slipRecord)} title={`Salary Slip — ${slipRecord?.employeeName || ''} (${slipRecord?.month || ''})`} onClose={() => setSlipRecord(null)}>
        {slipRecord && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="text-base font-bold text-slate-900 dark:text-white">{state.company.name}</div>
                <div className="text-slate-500">{state.company.address}</div>
              </div>
              <div className="text-right font-mono">
                <div>{slipRecord.empCode}</div>
                <div>{slipRecord.department}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="font-semibold border-b border-slate-200 dark:border-slate-700 pb-1">Earnings</div>
                <div className="flex justify-between"><span>Gross Salary</span><span className="font-mono">{fmt(slipRecord.grossSalary)}</span></div>
                <div className="flex justify-between"><span>Overtime ({slipRecord.overtimeHours}h)</span><span className="font-mono">{fmt(slipRecord.overtimeAmount)}</span></div>
                <div className="flex justify-between"><span>Festival Bonus</span><span className="font-mono">{fmt(slipRecord.festivalBonus || 0)}</span></div>
                <div className="flex justify-between"><span>Attendance Bonus</span><span className="font-mono">{fmt(slipRecord.attendanceBonus || 0)}</span></div>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold border-b border-slate-200 dark:border-slate-700 pb-1">Deductions</div>
                <div className="flex justify-between"><span>Absent ({slipRecord.absentDays}d)</span><span className="font-mono">{fmt(slipRecord.absentDeduction || 0)}</span></div>
                <div className="flex justify-between"><span>Loan Installment</span><span className="font-mono">{fmt(slipRecord.loanDeduction || 0)}</span></div>
                <div className="flex justify-between"><span>Advance Recovery</span><span className="font-mono">{fmt(slipRecord.advanceDeduction)}</span></div>
                <div className="flex justify-between"><span>Other</span><span className="font-mono">{fmt(slipRecord.otherDeduction)}</span></div>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm font-bold">
              <span>Net Payable Salary ({slipRecord.status})</span>
              <span className="font-mono">{fmt(slipRecord.netPayable)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Stage: {slipRecord.workflowStage || 'HR Preparation'}</span>
              <span>Bank Ref: {slipRecord.bankRef || 'Pending confirmation'}</span>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" className={secondaryBtnCls} onClick={() => setSlipRecord(null)}>Close</button>
              <button type="button" className={primaryBtnCls} onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Slip
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bank Account Modal */}
      <Modal open={bankModal} title="Add Employee Bank Account" onClose={() => setBankModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSaveBankAccount} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="bk-emp">Employee</label>
            <select id="bk-emp" className={inputCls} value={bankForm.employeeId} onChange={(e) => setBankForm({ ...bankForm, employeeId: e.target.value })}>
              {state.employees.map((e) => <option key={e.id} value={e.id}>{e.empCode} — {e.name}</option>)}
            </select>
          </div>
          <div><label className={labelCls} htmlFor="bk-name">Bank Name *</label><input id="bk-name" className={inputCls} value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} required /></div>
          <div><label className={labelCls} htmlFor="bk-holder">Account Holder</label><input id="bk-holder" className={inputCls} value={bankForm.accountHolderName} onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="bk-num">Account Number *</label><input id="bk-num" className={`${inputCls} font-mono`} value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} required /></div>
          <div><label className={labelCls} htmlFor="bk-rt">Routing Number</label><input id="bk-rt" className={`${inputCls} font-mono`} value={bankForm.routingNumber} onChange={(e) => setBankForm({ ...bankForm, routingNumber: e.target.value })} required /></div>
          <div><label className={labelCls} htmlFor="bk-br">Branch Name</label><input id="bk-br" className={inputCls} value={bankForm.branchName} onChange={(e) => setBankForm({ ...bankForm, branchName: e.target.value })} /></div>
          <div>
            <label className={labelCls} htmlFor="bk-mth">Method</label>
            <select id="bk-mth" className={inputCls} value={bankForm.paymentMethod} onChange={(e) => setBankForm({ ...bankForm, paymentMethod: e.target.value as EmployeeBankAccount['paymentMethod'] })}>
              <option value="Bank">Bank</option><option value="bKash">bKash</option><option value="Nagad">Nagad</option><option value="Cash">Cash</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setBankModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Bank Account</button>
          </div>
        </form>
      </Modal>

      {/* Loan Modal */}
      <Modal open={loanModal} title="Record Employee Loan or Advance" onClose={() => setLoanModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSaveLoan} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="ln-emp">Employee</label>
              <select id="ln-emp" className={inputCls} value={loanForm.employeeId} onChange={(e) => setLoanForm({ ...loanForm, employeeId: e.target.value })}>
                {state.employees.map((e) => <option key={e.id} value={e.id}>{e.empCode} — {e.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="ln-type">Type</label>
              <select id="ln-type" className={inputCls} value={loanForm.type} onChange={(e) => setLoanForm({ ...loanForm, type: e.target.value as 'Loan' | 'Advance' })}>
                <option value="Loan">Loan</option><option value="Advance">Advance Salary</option>
              </select>
            </div>
            <div><label className={labelCls} htmlFor="ln-amt">Principal (৳)</label><input id="ln-amt" type="number" className={inputCls} value={loanForm.principalAmount} onChange={(e) => setLoanForm({ ...loanForm, principalAmount: Number(e.target.value) })} required /></div>
            <div><label className={labelCls} htmlFor="ln-ins">Monthly Installment (৳)</label><input id="ln-ins" type="number" className={inputCls} value={loanForm.monthlyInstallment} onChange={(e) => setLoanForm({ ...loanForm, monthlyInstallment: Number(e.target.value) })} required /></div>
          </div>
          <div><label className={labelCls} htmlFor="ln-rsn">Reason</label><input id="ln-rsn" className={inputCls} value={loanForm.reason} onChange={(e) => setLoanForm({ ...loanForm, reason: e.target.value })} required /></div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setLoanModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Record</button>
          </div>
        </form>
      </Modal>

      {/* Notice Modal */}
      <Modal open={noticeModal} title="Publish Notice Board Announcement" onClose={() => setNoticeModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSaveNotice} className="space-y-3">
          <div><label className={labelCls} htmlFor="nt-t">Title *</label><input id="nt-t" className={inputCls} value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} required /></div>
          <div>
            <label className={labelCls} htmlFor="nt-c">Category</label>
            <select id="nt-c" className={inputCls} value={noticeForm.category} onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value as typeof noticeForm.category })}>
              {['Payroll', 'HR', 'Holiday', 'Safety', 'General'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div><label className={labelCls} htmlFor="nt-b">Announcement Body *</label><textarea id="nt-b" rows={4} className={inputCls} value={noticeForm.body} onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })} required /></div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setNoticeModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Publish Notice</button>
          </div>
        </form>
      </Modal>

      <MfaChallengeModal
        open={Boolean(pendingMfa)}
        actionTitle={`${pendingMfa?.targetStage || ''} — ${pendingMfa?.payroll.employeeName || ''}`}
        amountLabel={pendingMfa ? fmt(pendingMfa.payroll.netPayable) : undefined}
        onCancel={() => setPendingMfa(null)}
        onVerified={(ts) => {
          if (pendingMfa) {
            const res = advancePayrollStage(pendingMfa.payroll.id, pendingMfa.targetStage, ts);
            if (!res.ok) notify(res.error || 'Approval failed.', 'error');
          }
          setPendingMfa(null);
        }}
      />
    </div>
  );
}
