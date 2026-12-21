import React, { useMemo, useState } from 'react';
import { Bell, Calendar, Lock, Printer } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import {
  inputCls,
  KpiCard,
  labelCls,
  PageHeader,
  primaryBtnCls,
  StatusText,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';
import { maskAccountNumber } from '../utils/erpCalculations';

export function EmployeePortalModule() {
  const { state, fmt, addLeaveRequest, setActiveSelfServiceEmpId } = useERP();
  const canSwitchEmployee = ['Super Admin', 'Factory Owner', 'HR Manager'].includes(state.currentRole);

  const currentEmp = useMemo(() => {
    const id = state.activeSelfServiceEmpId || state.employees[0]?.id;
    return state.employees.find((e) => e.id === id) || state.employees[0];
  }, [state.activeSelfServiceEmpId, state.employees]);

  const [leaveType, setLeaveType] = useState<'Casual' | 'Sick' | 'Earned' | 'Maternity' | 'Festival'>('Casual');
  const [fromDate, setFromDate] = useState('2026-12-20');
  const [toDate, setToDate] = useState('2026-12-21');
  const [reason, setReason] = useState('');

  if (!currentEmp) {
    return <div className="p-6 text-sm text-slate-500">No employee profile found.</div>;
  }

  const myAttendance = state.attendance.filter((a) => a.employeeId === currentEmp.id);
  const myPayroll = state.payroll.filter((p) => p.employeeId === currentEmp.id);
  const latestSlip = myPayroll[0];
  const myLoans = state.loans.filter((l) => l.employeeId === currentEmp.id);
  const myLeaves = state.leaveRequests.filter((l) => l.employeeId === currentEmp.id);
  const myBank = state.bankAccounts.find((b) => b.employeeId === currentEmp.id);
  const myPayments = state.bankTransactions.filter((t) => t.employeeId === currentEmp.id);

  const totalOt = myAttendance.reduce((s, a) => s + a.overtimeHours, 0);
  const totalLoanBalance = myLoans.filter((l) => l.status === 'Active').reduce((s, l) => s + l.remainingBalance, 0);
  const usedLeaveDays = myLeaves.filter((l) => l.status === 'Approved').reduce((s, l) => s + l.days, 0);
  const grossMonthly =
    currentEmp.basicSalary +
    currentEmp.houseRentAllowance +
    currentEmp.medicalAllowance +
    currentEmp.transportAllowance +
    currentEmp.foodAllowance;

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const d1 = new Date(fromDate).getTime();
    const d2 = new Date(toDate).getTime();
    const days = Number.isFinite(d1) && Number.isFinite(d2) && d2 >= d1 ? Math.round((d2 - d1) / 86400000) + 1 : 1;
    addLeaveRequest({
      factoryId: currentEmp.factoryId,
      employeeId: currentEmp.id,
      empCode: currentEmp.empCode,
      employeeName: currentEmp.name,
      leaveType,
      fromDate,
      toDate,
      days,
      reason: reason.trim() || 'Personal request',
    });
    setReason('');
  };

  return (
    <div>
      <PageHeader
        title="Employee Self-Service Portal"
        subtitle="Isolated personal workspace showing only the signed-in employee's profile, attendance, overtime, leave balance, salary slip, loan balance, and notices."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            {canSwitchEmployee && (
              <select
                value={currentEmp.id}
                onChange={(e) => setActiveSelfServiceEmpId(e.target.value)}
                aria-label="Preview employee record"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
              >
                {state.employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.empCode} — {emp.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className={primaryBtnCls} onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Salary Slip
            </button>
          </div>
        }
      />

      <div className="mb-5 flex items-center gap-2 rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 px-4 py-2.5 text-xs text-sky-900 dark:text-sky-100">
        <Lock className="h-4 w-4 shrink-0" />
        <span>
          <strong>Privacy Isolation Active:</strong> You are viewing only <strong>{currentEmp.name}</strong> ({currentEmp.empCode}). Employees cannot view or query other employees&apos; salary, loan, or bank records.
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Monthly Gross Salary" value={fmt(grossMonthly)} meta={currentEmp.designation} />
        <KpiCard label="Logged OT Hours" value={`${totalOt} hrs`} meta="Current records" tone="positive" />
        <KpiCard label="Leave Balance" value={`${Math.max(0, 20 - usedLeaveDays)} days`} meta={`${usedLeaveDays} approved used`} />
        <KpiCard label="Active Loan Balance" value={fmt(totalLoanBalance)} meta={`${myLoans.length} record(s)`} tone={totalLoanBalance > 0 ? 'warning' : 'neutral'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        {/* Profile + Bank Card */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
            My Profile &amp; Bank Details
          </h2>
          <div className="grid grid-cols-2 gap-y-2 pt-1">
            <span className="text-slate-500">Employee ID</span><span className="font-mono font-semibold">{currentEmp.empCode}</span>
            <span className="text-slate-500">Department</span><span className="font-medium">{currentEmp.department}</span>
            <span className="text-slate-500">Shift</span><span>{currentEmp.shift}</span>
            <span className="text-slate-500">Joined</span><span className="font-mono">{currentEmp.joiningDate}</span>
            <span className="text-slate-500">Phone</span><span className="font-mono">{currentEmp.phone}</span>
            <span className="text-slate-500">Bank</span><span>{myBank?.bankName || currentEmp.paymentMethod}</span>
            <span className="text-slate-500">Account No</span>
            <span className="font-mono">{myBank ? maskAccountNumber(myBank.accountNumber, false) : 'Not added'}</span>
            <span className="text-slate-500">Bank Status</span>
            <span>{myBank ? <StatusText status={myBank.verificationStatus} /> : 'Pending'}</span>
          </div>
        </div>

        {/* Printable Salary Slip */}
        <div className="lg:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {state.company.name} — Salary Slip
              </h2>
              <div className="text-[11px] text-slate-500">
                {latestSlip ? `Period: ${latestSlip.month} · Workflow: ${latestSlip.workflowStage || 'HR Preparation'}` : 'No payroll generated yet'}
              </div>
            </div>
            {latestSlip && <StatusText status={latestSlip.status} />}
          </div>

          {latestSlip ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3">
                <div className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Earnings</div>
                <div className="flex justify-between"><span>Basic Salary</span><span className="font-mono">{fmt(currentEmp.basicSalary)}</span></div>
                <div className="flex justify-between"><span>Allowances (HR/Med/Tr/Food)</span><span className="font-mono">{fmt(grossMonthly - currentEmp.basicSalary)}</span></div>
                <div className="flex justify-between"><span>Overtime ({latestSlip.overtimeHours}h)</span><span className="font-mono">{fmt(latestSlip.overtimeAmount)}</span></div>
                <div className="flex justify-between"><span>Bonuses (Festival + Att.)</span><span className="font-mono">{fmt(latestSlip.bonus)}</span></div>
                <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1.5 font-semibold">
                  <span>Total Earnings</span>
                  <span className="font-mono">{fmt(latestSlip.grossSalary + latestSlip.overtimeAmount + latestSlip.bonus)}</span>
                </div>
              </div>
              <div className="space-y-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3">
                <div className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Deductions &amp; Net Pay</div>
                <div className="flex justify-between"><span>Absent Deduction ({latestSlip.absentDays}d)</span><span className="font-mono">{fmt(latestSlip.absentDeduction || 0)}</span></div>
                <div className="flex justify-between"><span>Loan Installment</span><span className="font-mono">{fmt(latestSlip.loanDeduction || 0)}</span></div>
                <div className="flex justify-between"><span>Advance Recovery</span><span className="font-mono">{fmt(latestSlip.advanceDeduction)}</span></div>
                <div className="flex justify-between"><span>Other Deductions</span><span className="font-mono">{fmt(latestSlip.otherDeduction)}</span></div>
                <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1.5 font-bold text-navy-900 dark:text-sky-300 text-sm">
                  <span>Net Payable</span>
                  <span className="font-mono">{fmt(latestSlip.netPayable)}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-4">No salary slip available for this employee yet.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        {/* Leave request + history */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Calendar className="h-4 w-4 text-sky-600" />
            Apply for Leave
          </h2>
          <form onSubmit={handleLeaveSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className={labelCls} htmlFor="lv-type">Type</label>
              <select id="lv-type" className={inputCls} value={leaveType} onChange={(e) => setLeaveType(e.target.value as typeof leaveType)}>
                {['Casual', 'Sick', 'Earned', 'Maternity', 'Festival'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="lv-from">From</label>
              <input id="lv-from" type="date" className={inputCls} value={fromDate} onChange={(e) => setFromDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls} htmlFor="lv-to">To</label>
              <input id="lv-to" type="date" className={inputCls} value={toDate} onChange={(e) => setToDate(e.target.value)} required />
            </div>
            <div className="sm:col-span-2">
              <input className={inputCls} placeholder="Reason for leave" value={reason} onChange={(e) => setReason(e.target.value)} required />
            </div>
            <button type="submit" className={primaryBtnCls}>Submit Request</button>
          </form>

          <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-3">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>Type</th>
                  <th className={tableThCls}>Dates</th>
                  <th className={tableThCls}>Days</th>
                  <th className={tableThCls}>Status</th>
                </tr>
              </thead>
              <tbody>
                {myLeaves.length === 0 ? (
                  <tr><td colSpan={4} className={`${tableTdCls} text-slate-400`}>No leave applications yet.</td></tr>
                ) : (
                  myLeaves.map((l) => (
                    <tr key={l.id}>
                      <td className={tableTdCls}>{l.leaveType}</td>
                      <td className={`${tableTdCls} font-mono`}>{l.fromDate} → {l.toDate}</td>
                      <td className={`${tableTdCls} font-mono`}>{l.days}</td>
                      <td className={tableTdCls}><StatusText status={l.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Notice Board */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Bell className="h-4 w-4 text-amber-600" />
            Factory Notice Board
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.notices.map((n) => (
              <div key={n.id} className="py-3 first:pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</span>
                  <span className="text-[11px] font-mono text-slate-500">{n.postedAt}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                <div className="mt-1 text-[10px] text-slate-400">{n.category} · Posted by {n.postedBy}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Payment & Loan history */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
          My Bank Payment History
        </div>
        <table className="w-full">
          <thead>
            <tr>
              <th className={tableThCls}>Month</th>
              <th className={tableThCls}>Reference</th>
              <th className={tableThCls}>Bank Tx ID</th>
              <th className={tableThCls}>Amount</th>
              <th className={tableThCls}>Status</th>
            </tr>
          </thead>
          <tbody>
            {myPayments.length === 0 ? (
              <tr><td colSpan={5} className={`${tableTdCls} text-slate-400`}>No bank payment history recorded yet.</td></tr>
            ) : (
              myPayments.map((tx) => (
                <tr key={tx.id}>
                  <td className={`${tableTdCls} font-mono`}>{tx.month}</td>
                  <td className={`${tableTdCls} font-mono`}>{tx.paymentRef}</td>
                  <td className={`${tableTdCls} font-mono`}>{tx.bankTransactionId || 'Pending confirmation'}</td>
                  <td className={`${tableTdCls} font-mono font-semibold`}>{fmt(tx.amount)}</td>
                  <td className={tableTdCls}><StatusText status={tx.status} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
