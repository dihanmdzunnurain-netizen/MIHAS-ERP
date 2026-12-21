import React, { useMemo, useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { validateDoubleEntryJournal, exportToCSV } from '../utils/erpCalculations';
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

export function AccountsModule() {
  const { state, fmt, postJournalEntry, reverseJournalEntry, notify } = useERP();
  const [tab, setTab] = useState<'ledger' | 'journals' | 'labor' | 'pnl'>('ledger');
  const [modalOpen, setModalOpen] = useState(false);

  const [debitAccountId, setDebitAccountId] = useState(state.accounts[0]?.id || 'acc-1000');
  const [creditAccountId, setCreditAccountId] = useState(state.accounts[4]?.id || 'acc-4010');
  const [debitAmount, setDebitAmount] = useState(50000);
  const [creditAmount, setCreditAmount] = useState(50000);
  const [narration, setNarration] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState('2026-12-21');

  const canAccess = ['Super Admin', 'Factory Owner', 'General Manager', 'Accounts Manager'].includes(state.currentRole);

  const summary = useMemo(() => {
    const assets = state.accounts.filter((a) => a.type === 'Asset').reduce((s, a) => s + a.balance, 0);
    const liabilities = state.accounts.filter((a) => a.type === 'Liability').reduce((s, a) => s + a.balance, 0);
    const revenue = state.accounts.filter((a) => a.type === 'Revenue').reduce((s, a) => s + a.balance, 0);
    const expense = state.accounts.filter((a) => a.type === 'Expense').reduce((s, a) => s + a.balance, 0);
    return { assets, liabilities, equity: assets - liabilities, revenue, expense, netProfit: revenue - expense };
  }, [state.accounts]);

  const laborCost = useMemo(() => {
    const byDept = new Map<string, { name: string; count: number; gross: number; ot: number; net: number }>();
    const byOrder = new Map<string, { name: string; count: number; total: number }>();
    state.payroll.forEach((p) => {
      const d = byDept.get(p.department) || { name: p.department, count: 0, gross: 0, ot: 0, net: 0 };
      d.count += 1;
      d.gross += p.grossSalary;
      d.ot += p.overtimeAmount;
      d.net += p.netPayable;
      byDept.set(p.department, d);
      const ordKey = p.orderCode || 'General Overhead';
      const o = byOrder.get(ordKey) || { name: ordKey, count: 0, total: 0 };
      o.count += 1;
      o.total += p.netPayable;
      byOrder.set(ordKey, o);
    });
    return {
      byDept: Array.from(byDept.values()),
      byOrder: Array.from(byOrder.values()),
      totalLabor: state.payroll.reduce((s, p) => s + p.netPayable, 0),
    };
  }, [state.payroll]);

  const liveLines = [
    {
      accountId: debitAccountId,
      accountName: state.accounts.find((a) => a.id === debitAccountId)?.name || '',
      debit: debitAmount,
      credit: 0,
    },
    {
      accountId: creditAccountId,
      accountName: state.accounts.find((a) => a.id === creditAccountId)?.name || '',
      debit: 0,
      credit: creditAmount,
    },
  ];
  const balanceCheck = validateDoubleEntryJournal(liveLines);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanceCheck.balanced) {
      notify(`Journal unbalanced by ${balanceCheck.difference}. Debit must equal Credit.`, 'error');
      return;
    }
    if (debitAccountId === creditAccountId) {
      notify('Debit and Credit accounts must be different.', 'error');
      return;
    }
    const res = postJournalEntry({
      factoryId: state.factories[0]?.id || 'fac-ashulia-1',
      date,
      narration: narration.trim() || 'Balanced journal entry',
      reference: reference.trim() || `JV-${Date.now().toString().slice(-4)}`,
      lines: liveLines,
      totalDebit: balanceCheck.totalDebit,
      totalCredit: balanceCheck.totalCredit,
      status: 'Posted',
    });
    if (!res.ok) {
      notify(res.error || 'Could not post entry.', 'error');
      return;
    }
    setModalOpen(false);
    setNarration('');
    setReference('');
  };

  if (!canAccess) {
    return (
      <div>
        <PageHeader title="Accounts & Finance" subtitle="Restricted financial module" />
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-6 text-sm text-amber-900 dark:text-amber-200">
          Financial ledgers, bank books, and double-entry journals are restricted to Accounts Manager, General Manager, Factory Owner, and Super Admin roles.
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Accounts & Double-Entry Finance"
        subtitle="Chart of accounts, balanced double-entry journal vouchers, reversal workflow, P&L statement, and balance sheet."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'chart-of-accounts.csv',
                  ['Code', 'Account Name', 'Type', 'Balance (BDT)'],
                  state.accounts.map((a) => [a.code, a.name, a.type, a.balance])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Post Journal Entry
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total Assets" value={fmt(summary.assets, 'BDT')} meta="Cash, Bank, Receivables" />
        <KpiCard label="Total Liabilities" value={fmt(summary.liabilities, 'BDT')} meta="Supplier payables" tone="warning" />
        <KpiCard label="Export Revenue" value={fmt(summary.revenue, 'BDT')} meta="Cumulative ledger sales" tone="positive" />
        <KpiCard label="Net Profit / (Loss)" value={fmt(summary.netProfit, 'BDT')} meta={`Expenses ${fmt(summary.expense, 'BDT')}`} tone={summary.netProfit >= 0 ? 'positive' : 'danger'} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        {([
          ['ledger', 'Chart of Accounts'],
          ['journals', `Journal Entries (${state.journalEntries.length})`],
          ['labor', 'Labor Cost Analysis'],
          ['pnl', 'Monthly & Annual P&L'],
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

      {tab === 'ledger' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Code</th>
                <th className={tableThCls}>Account Head</th>
                <th className={tableThCls}>Type</th>
                <th className={`${tableThCls} text-right`}>Current Balance</th>
              </tr>
            </thead>
            <tbody>
              {state.accounts.map((a) => (
                <tr key={a.id}>
                  <td className={`${tableTdCls} font-mono font-semibold`}>{a.code}</td>
                  <td className={tableTdCls}>{a.name}</td>
                  <td className={tableTdCls}>{a.type}</td>
                  <td className={`${tableTdCls} text-right font-mono tabular-nums font-semibold`}>{fmt(a.balance, 'BDT')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'journals' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Voucher / Date</th>
                  <th className={tableThCls}>Narration / Ref</th>
                  <th className={tableThCls}>Debit</th>
                  <th className={tableThCls}>Credit</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Action</th>
                </tr>
              </thead>
              <tbody>
                {state.journalEntries.map((j) => (
                  <tr key={j.id}>
                    <td className={tableTdCls}>
                      <div className="font-mono font-semibold">{j.voucherNo}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{j.date}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{j.narration}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{j.reference}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(j.totalDebit, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(j.totalCredit, 'BDT')}</td>
                    <td className={tableTdCls}><StatusText status={j.status} /></td>
                    <td className={tableTdCls}>
                      {j.status === 'Posted' && (
                        <button
                          type="button"
                          onClick={() => reverseJournalEntry(j.id)}
                          className="text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'labor' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
              Department-wise Labor Cost
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Department</th>
                  <th className={tableThCls}>Rows</th>
                  <th className={tableThCls}>Gross</th>
                  <th className={tableThCls}>OT</th>
                  <th className={tableThCls}>Net Cost</th>
                </tr>
              </thead>
              <tbody>
                {laborCost.byDept.map((d) => (
                  <tr key={d.name}>
                    <td className={`${tableTdCls} font-semibold`}>{d.name}</td>
                    <td className={`${tableTdCls} font-mono`}>{d.count}</td>
                    <td className={`${tableTdCls} font-mono`}>{fmt(d.gross, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono`}>{fmt(d.ot, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono font-bold`}>{fmt(d.net, 'BDT')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
              Order-wise Labor Allocation
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Order Code</th>
                  <th className={tableThCls}>Employees</th>
                  <th className={tableThCls}>Allocated Cost</th>
                  <th className={tableThCls}>Share</th>
                </tr>
              </thead>
              <tbody>
                {laborCost.byOrder.map((o) => (
                  <tr key={o.name}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{o.name}</td>
                    <td className={`${tableTdCls} font-mono`}>{o.count}</td>
                    <td className={`${tableTdCls} font-mono font-bold`}>{fmt(o.total, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono`}>
                      {laborCost.totalLabor > 0 ? `${Math.round((o.total / laborCost.totalLabor) * 100)}%` : '0%'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-sm">
            <h3 className="font-semibold border-b border-slate-200 dark:border-slate-800 pb-2">Monthly Profit &amp; Loss</h3>
            <div className="flex justify-between py-1"><span>Revenue (Posted)</span><span className="font-mono font-semibold">{fmt(summary.revenue, 'BDT')}</span></div>
            <div className="flex justify-between py-1"><span>Operating Expenses</span><span className="font-mono text-rose-700 dark:text-rose-400">({fmt(summary.expense, 'BDT')})</span></div>
            <div className="flex justify-between py-1 text-xs text-slate-500"><span>Includes Payroll Labor</span><span className="font-mono">{fmt(laborCost.totalLabor, 'BDT')}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold">
              <span>Net Profit</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">{fmt(summary.netProfit, 'BDT')}</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-sm">
            <h3 className="font-semibold border-b border-slate-200 dark:border-slate-800 pb-2">Annualized P&amp;L Projection (×12)</h3>
            <div className="flex justify-between py-1"><span>Projected Revenue</span><span className="font-mono font-semibold">{fmt(summary.revenue * 12, 'BDT')}</span></div>
            <div className="flex justify-between py-1"><span>Projected Expenses</span><span className="font-mono text-rose-700 dark:text-rose-400">({fmt(summary.expense * 12, 'BDT')})</span></div>
            <div className="flex justify-between py-1 text-xs text-slate-500"><span>Annual Labor Run-Rate</span><span className="font-mono">{fmt(laborCost.totalLabor * 12, 'BDT')}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold">
              <span>Projected Annual Profit</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">{fmt(summary.netProfit * 12, 'BDT')}</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-sm">
            <h3 className="font-semibold border-b border-slate-200 dark:border-slate-800 pb-2">Balance Sheet Summary</h3>
            <div className="flex justify-between py-1"><span>Total Assets</span><span className="font-mono font-semibold">{fmt(summary.assets, 'BDT')}</span></div>
            <div className="flex justify-between py-1"><span>Total Liabilities</span><span className="font-mono">{fmt(summary.liabilities, 'BDT')}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold">
              <span>Net Equity</span>
              <span className="font-mono">{fmt(summary.equity, 'BDT')}</span>
            </div>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Post Balanced Double-Entry Journal" onClose={() => setModalOpen(false)}>
        <form onSubmit={handlePost} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="jv-date">Date</label>
              <input id="jv-date" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls} htmlFor="jv-ref">Reference / Chq No</label>
              <input id="jv-ref" className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. TT-DBBL-412" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="jv-dr-acc">Debit Account</label>
              <select id="jv-dr-acc" className={inputCls} value={debitAccountId} onChange={(e) => setDebitAccountId(e.target.value)}>
                {state.accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="jv-dr-amt">Debit Amount (BDT)</label>
              <input id="jv-dr-amt" type="number" min={1} className={`${inputCls} font-mono`} value={debitAmount} onChange={(e) => setDebitAmount(Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="jv-cr-acc">Credit Account</label>
              <select id="jv-cr-acc" className={inputCls} value={creditAccountId} onChange={(e) => setCreditAccountId(e.target.value)}>
                {state.accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="jv-cr-amt">Credit Amount (BDT)</label>
              <input id="jv-cr-amt" type="number" min={1} className={`${inputCls} font-mono`} value={creditAmount} onChange={(e) => setCreditAmount(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="jv-narr">Narration *</label>
            <input id="jv-narr" className={inputCls} value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Describe transaction purpose" required />
          </div>
          <div className={`rounded-lg p-3 text-xs flex justify-between ${
            balanceCheck.balanced
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-900'
          }`}>
            <span>Dr: <strong className="font-mono">{fmt(balanceCheck.totalDebit, 'BDT')}</strong> · Cr: <strong className="font-mono">{fmt(balanceCheck.totalCredit, 'BDT')}</strong></span>
            <span>{balanceCheck.balanced ? 'Balanced' : `Out of balance by ${fmt(balanceCheck.difference, 'BDT')}`}</span>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls} disabled={!balanceCheck.balanced}>Post Voucher</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
