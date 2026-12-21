import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Plus,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useERP } from '../context/ERPContext';
import {
  EmptyState,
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
  BankConfirmationInput,
  exportToCSV,
  exportToExcelXML,
  maskAccountNumber,
} from '../utils/erpCalculations';
import { BankPaymentTransaction, BankSalaryBatch } from '../types/erp';

function parseConfirmationCsv(text: string): BankConfirmationInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const rows: BankConfirmationInput[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.replace(/^"|"$/g, '').trim());
    if (i === 0 && /payment.?ref/i.test(parts[0] || '')) continue;
    if (!parts[0]) continue;
    rows.push({
      paymentRef: parts[0] || '',
      bankTransactionId: parts[1] || '',
      status: parts[2] || '',
      failureReason: parts[3] || '',
    });
  }
  return rows;
}

export function BankPayrollModule() {
  const {
    state,
    fmt,
    notify,
    createBankSalaryBatch,
    authorizeBankBatch,
    markBankBatchExported,
    importBankConfirmations,
    retryFailedBankTransactions,
    addBankTemplate,
  } = useERP();

  const canViewFullAccount = ['Super Admin', 'Factory Owner', 'Accounts Manager'].includes(state.currentRole);
  const canAuthorize = ['Super Admin', 'Factory Owner', 'Accounts Manager'].includes(state.currentRole);

  const [tab, setTab] = useState<'batches' | 'transactions' | 'templates'>('batches');
  const [selectedBatchId, setSelectedBatchId] = useState<string>(state.bankBatches[0]?.id || '');

  // New batch modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [month, setMonth] = useState('2026-11');
  const [deptFilter, setDeptFilter] = useState('All');
  const [bankName, setBankName] = useState(state.company.defaultBankName || 'Dutch-Bangla Bank PLC');
  const [templateId, setTemplateId] = useState(state.bankTemplates[0]?.id || '');
  const [selectedPayrollIds, setSelectedPayrollIds] = useState<string[]>([]);

  // Import confirmation modal
  const [importBatchId, setImportBatchId] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [lastImportReport, setLastImportReport] = useState<{
    paid: number;
    failed: number;
    ignored: { paymentRef: string; reason: string }[];
  } | null>(null);

  // MFA modal state
  const [mfaBatch, setMfaBatch] = useState<BankSalaryBatch | null>(null);

  // Audit drawer modal
  const [auditTx, setAuditTx] = useState<BankPaymentTransaction | null>(null);

  // Template modal
  const [tplOpen, setTplOpen] = useState(false);
  const [tplBank, setTplBank] = useState('');
  const [tplFormat, setTplFormat] = useState<'CSV' | 'XLS'>('CSV');
  const [tplDebit, setTplDebit] = useState('');
  const [tplCols, setTplCols] = useState('PaymentRef,EmployeeCode,EmployeeName,AccountNumber,RoutingNumber,Amount,Month');

  const scopedBatches = useMemo(
    () =>
      state.bankBatches.filter(
        (b) => state.activeFactoryId === 'all' || b.factoryId === state.activeFactoryId
      ),
    [state.activeFactoryId, state.bankBatches]
  );

  const scopedTxs = useMemo(() => {
    const base = state.bankTransactions.filter(
      (t) => state.activeFactoryId === 'all' || t.factoryId === state.activeFactoryId
    );
    return selectedBatchId ? base.filter((t) => t.batchId === selectedBatchId) : base;
  }, [selectedBatchId, state.activeFactoryId, state.bankTransactions]);

  const approvedPayrollForBatch = useMemo(() => {
    return state.payroll.filter((p) => {
      if (state.activeFactoryId !== 'all' && p.factoryId !== state.activeFactoryId) return false;
      if (p.month !== month) return false;
      if (deptFilter !== 'All' && p.department !== deptFilter) return false;
      return p.status === 'Approved' || p.status === 'Failed';
    });
  }, [deptFilter, month, state.activeFactoryId, state.payroll]);

  const departments = useMemo(
    () => ['All', ...Array.from(new Set(state.payroll.map((p) => p.department)))],
    [state.payroll]
  );

  const stats = useMemo(() => {
    const all = state.bankTransactions.filter(
      (t) => state.activeFactoryId === 'all' || t.factoryId === state.activeFactoryId
    );
    const paidAmount = all.filter((t) => t.status === 'Paid').reduce((s, t) => s + t.amount, 0);
    const pendingAmount = all
      .filter((t) => ['Queued', 'File Exported', 'Pending Confirmation'].includes(t.status))
      .reduce((s, t) => s + t.amount, 0);
    const failedAmount = all.filter((t) => t.status === 'Failed').reduce((s, t) => s + t.amount, 0);
    return {
      paidAmount,
      paidCount: all.filter((t) => t.status === 'Paid').length,
      pendingAmount,
      pendingCount: all.filter((t) => ['Queued', 'File Exported', 'Pending Confirmation'].includes(t.status)).length,
      failedAmount,
      failedCount: all.filter((t) => t.status === 'Failed').length,
      batchCount: scopedBatches.length,
    };
  }, [scopedBatches.length, state.activeFactoryId, state.bankTransactions]);

  const handleOpenCreate = () => {
    const ids = approvedPayrollForBatch.map((p) => p.id);
    setSelectedPayrollIds(ids);
    setCreateOpen(true);
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createBankSalaryBatch({
      month,
      departmentFilter: deptFilter,
      bankName,
      templateId,
      payrollIds: selectedPayrollIds,
    });
    if (!res.ok) {
      notify(res.error || 'Could not create batch.', 'error');
      return;
    }
    if (res.batch) setSelectedBatchId(res.batch.id);
    setCreateOpen(false);
  };

  const handleExportBatch = (batch: BankSalaryBatch, format: 'CSV' | 'XLS') => {
    const tpl = state.bankTemplates.find((t) => t.id === batch.templateId) || state.bankTemplates[0];
    const txs = state.bankTransactions.filter((t) => t.batchId === batch.id && t.status !== 'Paid');
    if (txs.length === 0) {
      notify('No unpaid transactions remain in this batch to export.', 'info');
      return;
    }
    const headers = tpl?.columns || [
      'PaymentRef',
      'EmployeeCode',
      'EmployeeName',
      'AccountNumber',
      'RoutingNumber',
      'Amount',
      'Month',
    ];
    const rows = txs.map((tx) =>
      headers.map((col) => {
        const key = col.toLowerCase();
        if (key.includes('ref')) return tx.paymentRef;
        if (key.includes('code')) return tx.empCode;
        if (key.includes('name') && key.includes('bank')) return tx.bankName;
        if (key.includes('name')) return tx.employeeName;
        if (key.includes('account')) return tx.accountNumber;
        if (key.includes('routing')) return tx.routingNumber;
        if (key.includes('amount')) return tx.amount;
        if (key.includes('month')) return tx.month;
        if (key.includes('debit')) return tpl?.debitAccountNumber || '';
        return tx.department;
      })
    );
    const filename = `${batch.batchNo}-${batch.bankName.replace(/\s+/g, '_')}`;
    if (format === 'CSV') {
      exportToCSV(filename, headers, rows);
    } else {
      exportToExcelXML(filename, batch.batchNo, headers, rows);
    }
    markBankBatchExported(batch.id);
  };

  const handleLoadSampleConfirmation = () => {
    if (!importBatchId) return;
    const txs = state.bankTransactions.filter((t) => t.batchId === importBatchId && t.status !== 'Paid');
    if (txs.length === 0) {
      notify('All transactions in this batch are already confirmed Paid.', 'info');
      return;
    }
    const lines = [
      'PaymentRef,BankTransactionId,Status,FailureReason',
      ...txs.map((t, idx) =>
        idx === txs.length - 1 && txs.length > 1
          ? `${t.paymentRef},,FAILED,Account name mismatch`
          : `${t.paymentRef},DBBLTX${Date.now().toString().slice(-6)}${idx},SUCCESS,`
      ),
    ];
    setConfirmText(lines.join('\n'));
  };

  const handleImportConfirmations = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importBatchId) return;
    const parsed = parseConfirmationCsv(confirmText);
    if (parsed.length === 0) {
      notify('Provide at least one confirmation row (PaymentRef,BankTransactionId,Status,FailureReason).', 'error');
      return;
    }
    const res = importBankConfirmations(importBatchId, parsed);
    if (!res.ok) {
      notify(res.error || 'Import failed.', 'error');
      return;
    }
    setLastImportReport({ paid: res.paid, failed: res.failed, ignored: res.ignored });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setConfirmText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplBank.trim()) return;
    addBankTemplate({
      bankName: tplBank.trim(),
      format: tplFormat,
      debitAccountNumber: tplDebit.trim() || '110-101-XXXX',
      columns: tplCols.split(',').map((c) => c.trim()).filter(Boolean),
      apiIntegrationStatus: 'File Upload Only',
    });
    setTplOpen(false);
    setTplBank('');
  };

  return (
    <div>
      <PageHeader
        title="Bulk Bank Salary Payment"
        subtitle="Generate authorized salary batches, export bank-specific CSV/Excel files, and reconcile strictly against verified bank payment confirmations."
        actions={
          <button type="button" className={primaryBtnCls} onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" />
            New Salary Batch
          </button>
        }
      />

      <div className="mb-5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-100">
        <strong>Strict Payment Control:</strong> Exporting a bank CSV or Excel upload file <strong>never</strong> marks salaries as Paid. Transactions remain Pending Confirmation until an explicit bank confirmation file with a valid <code>BankTransactionId</code> is imported and reconciled. Future direct bank API integration is reserved for officially authorized banking APIs only.
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Salary Batches" value={stats.batchCount} meta="Duplicate-guarded" />
        <KpiCard label="Confirmed Paid" value={fmt(stats.paidAmount)} meta={`${stats.paidCount} verified tx`} tone="positive" />
        <KpiCard label="Pending Confirmation" value={fmt(stats.pendingAmount)} meta={`${stats.pendingCount} awaiting bank`} tone="warning" />
        <KpiCard label="Failed Transactions" value={fmt(stats.failedAmount)} meta={`${stats.failedCount} retryable`} tone={stats.failedCount > 0 ? 'danger' : 'neutral'} />
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 mb-5">
        {([
          ['batches', 'Payment Batches'],
          ['transactions', 'Transactions & Audit Trail'],
          ['templates', 'Bank Upload Templates'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === key
                ? 'border-navy-800 text-navy-900 dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'batches' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {scopedBatches.length === 0 ? (
            <EmptyState
              title="No bank salary batches yet"
              description="Create a batch from Owner-Approved payroll records to export bank files safely."
              actionLabel="New Salary Batch"
              onAction={handleOpenCreate}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={tableThCls}>Batch No</th>
                    <th className={tableThCls}>Month / Dept</th>
                    <th className={tableThCls}>Bank</th>
                    <th className={tableThCls}>Employees</th>
                    <th className={tableThCls}>Total Amount</th>
                    <th className={tableThCls}>Paid / Pending / Failed</th>
                    <th className={tableThCls}>Status</th>
                    <th className={tableThCls}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedBatches.map((batch) => (
                    <tr key={batch.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className={`${tableTdCls} font-mono font-semibold`}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBatchId(batch.id);
                            setTab('transactions');
                          }}
                          className="text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          {batch.batchNo}
                        </button>
                      </td>
                      <td className={tableTdCls}>
                        <div className="font-medium">{batch.month}</div>
                        <div className="text-[11px] text-slate-500">{batch.departmentFilter}</div>
                      </td>
                      <td className={tableTdCls}>{batch.bankName}</td>
                      <td className={`${tableTdCls} font-mono`}>{batch.totalEmployees}</td>
                      <td className={`${tableTdCls} font-mono font-semibold`}>{fmt(batch.totalAmount)}</td>
                      <td className={`${tableTdCls} font-mono`}>
                        <span className="text-emerald-700 dark:text-emerald-400">{batch.paidCount}</span>
                        {' / '}
                        <span className="text-amber-700 dark:text-amber-400">{batch.pendingCount}</span>
                        {' / '}
                        <span className="text-rose-700 dark:text-rose-400">{batch.failedCount}</span>
                      </td>
                      <td className={tableTdCls}>
                        <StatusText status={batch.status} />
                      </td>
                      <td className={tableTdCls}>
                        <div className="flex flex-wrap gap-1.5">
                          {batch.status === 'Draft' && canAuthorize && (
                            <button
                              type="button"
                              onClick={() => setMfaBatch(batch)}
                              className="inline-flex items-center gap-1 rounded border border-sky-300 dark:border-sky-800 px-2 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 cursor-pointer"
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Authorize
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleExportBatch(batch, 'CSV')}
                            disabled={batch.status === 'Reconciled'}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            CSV
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportBatch(batch, 'XLS')}
                            disabled={batch.status === 'Reconciled'}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                          >
                            <FileSpreadsheet className="h-3 w-3" />
                            Excel
                          </button>
                          {batch.status !== 'Reconciled' && (
                            <button
                              type="button"
                              onClick={() => {
                                setImportBatchId(batch.id);
                                setConfirmText('');
                                setLastImportReport(null);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-emerald-700 hover:bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <Upload className="h-3 w-3" />
                              Import Confirm
                            </button>
                          )}
                          {batch.failedCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const r = retryFailedBankTransactions(batch.id);
                                if (!r.ok) notify(r.error || 'Cannot retry.', 'error');
                              }}
                              className="inline-flex items-center gap-1 rounded bg-rose-700 hover:bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Retry Failed
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor="batch-filter">
              Filter by Batch:
            </label>
            <select
              id="batch-filter"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            >
              <option value="">All Batches</option>
              {scopedBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchNo} ({b.month} · {b.status})
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>Payment Ref</th>
                  <th className={tableThCls}>Employee</th>
                  <th className={tableThCls}>Bank / Account</th>
                  <th className={tableThCls}>Amount</th>
                  <th className={tableThCls}>Bank Tx ID</th>
                  <th className={tableThCls}>Retries</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Audit</th>
                </tr>
              </thead>
              <tbody>
                {scopedTxs.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className={`${tableTdCls} font-mono font-semibold`}>{tx.paymentRef}</td>
                    <td className={tableTdCls}>
                      <div className="font-medium">{tx.employeeName}</div>
                      <div className="text-[11px] text-slate-500">
                        {tx.empCode} · {tx.department}
                      </div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{tx.bankName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {maskAccountNumber(tx.accountNumber, canViewFullAccount)} · {tx.routingNumber}
                      </div>
                    </td>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{fmt(tx.amount)}</td>
                    <td className={`${tableTdCls} font-mono`}>
                      {tx.bankTransactionId || <span className="text-slate-400">Awaiting bank</span>}
                      {tx.failureReason && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400 font-sans">
                          {tx.failureReason}
                        </div>
                      )}
                    </td>
                    <td className={`${tableTdCls} font-mono`}>{tx.retryCount}</td>
                    <td className={tableTdCls}>
                      <StatusText
                        status={tx.status}
                        tone={
                          tx.status === 'Paid'
                            ? 'positive'
                            : tx.status === 'Failed'
                            ? 'danger'
                            : 'warning'
                        }
                      />
                    </td>
                    <td className={tableTdCls}>
                      <button
                        type="button"
                        onClick={() => setAuditTx(tx)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <History className="h-3 w-3" />
                        Log ({tx.auditTrail.length})
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" className={secondaryBtnCls} onClick={() => setTplOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Bank Template
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.bankTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{tpl.bankName}</div>
                    <div className="text-xs text-slate-500 font-mono">Debit A/C: {tpl.debitAccountNumber}</div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">{tpl.format}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  <strong>Columns:</strong> {tpl.columns.join(', ')}
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                  Integration: {tpl.apiIntegrationStatus}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Batch Modal */}
      <Modal open={createOpen} title="Generate Approved Bank Salary Batch" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="bat-month">Payroll Month</label>
              <input id="bat-month" type="month" className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls} htmlFor="bat-dept">Department</label>
              <select id="bat-dept" className={inputCls} value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="bat-bank">Disbursement Bank</label>
              <input id="bat-bank" className={inputCls} value={bankName} onChange={(e) => setBankName(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls} htmlFor="bat-tpl">Upload Template</label>
              <select id="bat-tpl" className={inputCls} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {state.bankTemplates.map((t) => (
                  <option key={t.id} value={t.id}>{t.bankName} ({t.format})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2 max-h-56 overflow-y-auto">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Eligible Approved / Failed Payroll Rows ({approvedPayrollForBatch.length})
            </div>
            {approvedPayrollForBatch.length === 0 ? (
              <p className="text-xs text-slate-500">
                No Owner-Approved or Failed payroll rows found for {month}. Approve payroll in HR &amp; Payroll first.
              </p>
            ) : (
              approvedPayrollForBatch.map((p) => {
                const checked = selectedPayrollIds.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center justify-between gap-2 text-xs py-1 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedPayrollIds((prev) =>
                            checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                          )
                        }
                      />
                      <span className="font-medium">{p.employeeName}</span>
                      <span className="text-slate-500">({p.empCode} · {p.department})</span>
                    </span>
                    <span className="font-mono font-semibold">{fmt(p.netPayable)}</span>
                  </label>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls} disabled={selectedPayrollIds.length === 0}>
              Create Batch ({selectedPayrollIds.length})
            </button>
          </div>
        </form>
      </Modal>

      {/* Import Confirmation Modal */}
      <Modal
        open={Boolean(importBatchId)}
        title="Import Verified Bank Payment Confirmation"
        onClose={() => setImportBatchId(null)}
      >
        <form onSubmit={handleImportConfirmations} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Paste CSV lines or upload the bank return report. Format:{' '}
            <code className="font-mono">PaymentRef,BankTransactionId,Status,FailureReason</code>.
            Rows marked SUCCESS/PAID/SETTLED require a non-empty <code>BankTransactionId</code> before updating payroll to Paid and posting the balanced ledger payment entry.
          </p>
          <div className="flex flex-wrap gap-2">
            <label className={`${secondaryBtnCls} cursor-pointer`}>
              <Upload className="h-3.5 w-3.5" />
              Upload CSV File
              <input type="file" accept=".csv,.txt" className="hidden" onChange={handleFileUpload} />
            </label>
            <button type="button" className={secondaryBtnCls} onClick={handleLoadSampleConfirmation}>
              Fill Sample Bank Return
            </button>
          </div>
          <textarea
            rows={7}
            className={`${inputCls} font-mono text-xs`}
            placeholder="PaymentRef,BankTransactionId,Status,FailureReason"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            required
          />
          {lastImportReport && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                Reconciliation Result: {lastImportReport.paid} Paid · {lastImportReport.failed} Failed · {lastImportReport.ignored.length} Ignored
              </div>
              {lastImportReport.ignored.map((ig, i) => (
                <div key={i} className="text-amber-800 dark:text-amber-300">
                  {ig.paymentRef}: {ig.reason}
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setImportBatchId(null)}>Close</button>
            <button type="submit" className={primaryBtnCls}>Reconcile Bank Confirmations</button>
          </div>
        </form>
      </Modal>

      {/* Audit Trail Modal */}
      <Modal open={Boolean(auditTx)} title={`Payment Audit Trail — ${auditTx?.paymentRef || ''}`} onClose={() => setAuditTx(null)}>
        {auditTx && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
              <div><span className="text-slate-500">Employee:</span> <strong>{auditTx.employeeName}</strong></div>
              <div><span className="text-slate-500">Amount:</span> <strong className="font-mono">{fmt(auditTx.amount)}</strong></div>
              <div><span className="text-slate-500">Status:</span> <StatusText status={auditTx.status} /></div>
              <div><span className="text-slate-500">Idempotency Key:</span> <span className="font-mono">{auditTx.idempotencyKey}</span></div>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {auditTx.auditTrail.map((log, i) => (
                <div key={i} className="p-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{log.actor}</span>
                    <span className="font-mono">{log.timestamp}</span>
                  </div>
                  <div className="mt-1 text-slate-700 dark:text-slate-300">{log.note}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Bank Template Modal */}
      <Modal open={tplOpen} title="Add Configurable Bank Upload Template" onClose={() => setTplOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleCreateTemplate} className="space-y-3">
          <div>
            <label className={labelCls} htmlFor="tpl-bank">Bank Name *</label>
            <input id="tpl-bank" className={inputCls} value={tplBank} onChange={(e) => setTplBank(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="tpl-fmt">Format</label>
              <select id="tpl-fmt" className={inputCls} value={tplFormat} onChange={(e) => setTplFormat(e.target.value as 'CSV' | 'XLS')}>
                <option value="CSV">CSV</option>
                <option value="XLS">Excel (.xls)</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="tpl-debit">Company Debit A/C</label>
              <input id="tpl-debit" className={inputCls} value={tplDebit} onChange={(e) => setTplDebit(e.target.value)} placeholder="110-101-XXXX" />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="tpl-cols">Ordered Columns (comma-separated)</label>
            <input id="tpl-cols" className={`${inputCls} font-mono text-xs`} value={tplCols} onChange={(e) => setTplCols(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setTplOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Template</button>
          </div>
        </form>
      </Modal>

      <MfaChallengeModal
        open={Boolean(mfaBatch)}
        actionTitle={`Authorize Bank Salary Batch ${mfaBatch?.batchNo || ''}`}
        amountLabel={mfaBatch ? `${mfaBatch.totalEmployees} employees · ${fmt(mfaBatch.totalAmount)}` : undefined}
        onCancel={() => setMfaBatch(null)}
        onVerified={(ts) => {
          if (mfaBatch) {
            const res = authorizeBankBatch(mfaBatch.id, ts);
            if (!res.ok) notify(res.error || 'Authorization denied.', 'error');
          }
          setMfaBatch(null);
        }}
      />
    </div>
  );
}
