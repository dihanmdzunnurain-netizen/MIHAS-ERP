import React, { useMemo, useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { ProductionDepartment } from '../types/erp';
import {
  inputCls,
  KpiCard,
  labelCls,
  Modal,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';
import { evaluateProductionEntry, exportToCSV } from '../utils/erpCalculations';

const DEPTS: ('All' | ProductionDepartment)[] = ['All', 'Cutting', 'Sewing', 'Washing', 'Finishing', 'Packing', 'Quality'];

export function ProductionModule() {
  const { state, addProductionEntry, globalSearch, notify } = useERP();
  const [deptFilter, setDeptFilter] = useState<'All' | ProductionDepartment>('All');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    orderId: state.orders[0]?.id || '',
    department: 'Sewing' as ProductionDepartment,
    lineName: 'Line 04',
    shift: 'Day Shift' as 'Day Shift' | 'Night Shift' | 'General',
    color: 'Dark Indigo',
    size: '32',
    machineAllocation: 36,
    date: '2026-12-21',
    targetQty: 1200,
    actualQty: 1150,
    rejectQty: 10,
    alterQty: 20,
    reworkQty: 15,
  });

  const liveCalc = useMemo(() => evaluateProductionEntry(form), [form]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.productionEntries.filter((p) => {
      if (state.activeFactoryId !== 'all' && p.factoryId !== state.activeFactoryId) return false;
      if (deptFilter !== 'All' && p.department !== deptFilter) return false;
      if (!q) return true;
      return `${p.orderCode} ${p.styleNumber} ${p.department} ${p.lineName} ${p.color}`.toLowerCase().includes(q);
    });
  }, [deptFilter, globalSearch, state.activeFactoryId, state.productionEntries]);

  const totals = useMemo(() => {
    const target = filtered.reduce((s, p) => s + p.targetQty, 0);
    const actual = filtered.reduce((s, p) => s + p.actualQty, 0);
    const good = filtered.reduce((s, p) => s + p.goodQty, 0);
    const reject = filtered.reduce((s, p) => s + p.rejectQty, 0);
    const eff = target > 0 ? Math.round((good / target) * 1000) / 10 : 0;
    const bottlenecks = filtered.filter((p) => p.efficiencyPercent < 80).length;
    return { target, actual, good, reject, eff, bottlenecks };
  }, [filtered]);

  // WIP per active order across departments
  const wipRows = useMemo(() => {
    return state.orders
      .filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled')
      .map((o) => {
        const entries = state.productionEntries.filter((e) => e.orderId === o.id);
        const sum = (dept: ProductionDepartment) =>
          entries.filter((e) => e.department === dept).reduce((s, e) => s + e.goodQty, 0);
        const cut = sum('Cutting');
        const sew = sum('Sewing');
        const wash = sum('Washing');
        const pack = sum('Packing');
        return {
          orderCode: o.orderCode,
          styleNumber: o.styleNumber,
          orderQty: o.quantity,
          cut,
          sew,
          wash,
          pack,
          wip: Math.max(0, cut - pack),
          completionPct: o.quantity > 0 ? Math.round((pack / o.quantity) * 100) : 0,
        };
      });
  }, [state.orders, state.productionEntries]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveCalc.valid) {
      notify(liveCalc.error || 'Invalid quantities.', 'error');
      return;
    }
    const order = state.orders.find((o) => o.id === form.orderId);
    if (!order) {
      notify('Please select a valid order.', 'error');
      return;
    }
    const result = addProductionEntry({
      factoryId: order.factoryId,
      orderId: order.id,
      orderCode: order.orderCode,
      styleNumber: order.styleNumber,
      color: form.color.trim() || 'Standard',
      size: form.size.trim() || 'All',
      department: form.department,
      lineName: form.lineName.trim(),
      shift: form.shift,
      machineAllocation: form.machineAllocation,
      date: form.date,
      targetQty: form.targetQty,
      actualQty: form.actualQty,
      rejectQty: form.rejectQty,
      alterQty: form.alterQty,
      reworkQty: form.reworkQty,
      goodQty: liveCalc.goodQty,
      efficiencyPercent: liveCalc.efficiencyPercent,
    });
    if (!result.ok) {
      notify(result.error || 'Could not save entry.', 'error');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Production Management & WIP"
        subtitle="Department-wise production tracking with duplicate guard, reject/alter exclusion, efficiency %, and bottleneck alerts."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'production-report.csv',
                  ['Date', 'Order', 'Style', 'Dept', 'Line', 'Shift', 'Target', 'Actual', 'Reject', 'Alter', 'Rework', 'Good', 'Efficiency %'],
                  filtered.map((p) => [
                    p.date, p.orderCode, p.styleNumber, p.department, p.lineName, p.shift,
                    p.targetQty, p.actualQty, p.rejectQty, p.alterQty, p.reworkQty, p.goodQty, p.efficiencyPercent,
                  ])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Log Production
            </button>
          </>
        }
      />

      {/* Department Tabs */}
      <div className="mb-4 flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        {DEPTS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDeptFilter(d)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              deptFilter === d
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        <KpiCard label="Total Target" value={totals.target.toLocaleString()} meta="pcs planned" />
        <KpiCard label="Good Output" value={totals.good.toLocaleString()} meta={`${totals.actual.toLocaleString()} actual gross`} tone="positive" />
        <KpiCard label="Rejected Qty" value={totals.reject.toLocaleString()} meta="Excluded from good" tone={totals.reject > 50 ? 'warning' : 'neutral'} />
        <KpiCard label="Avg Efficiency" value={`${totals.eff}%`} meta="Good ÷ Target" tone={totals.eff >= 90 ? 'positive' : 'warning'} />
        <KpiCard label="Bottleneck Alerts" value={totals.bottlenecks} meta="Entries under 80% eff" tone={totals.bottlenecks > 0 ? 'danger' : 'positive'} />
      </div>

      {/* Daily Entries Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden mb-6">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
          Daily Production Entries
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Date</th>
                <th className={tableThCls}>Order / Style</th>
                <th className={tableThCls}>Dept / Line</th>
                <th className={tableThCls}>Color / Size</th>
                <th className={tableThCls}>Target</th>
                <th className={tableThCls}>Actual</th>
                <th className={tableThCls}>Rej / Alt / Rew</th>
                <th className={tableThCls}>Good</th>
                <th className={tableThCls}>Efficiency</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className={`${tableTdCls} font-mono`}>{p.date}</td>
                  <td className={tableTdCls}>
                    <div className="font-mono font-semibold">{p.orderCode}</div>
                    <div className="text-[11px] text-slate-500">{p.styleNumber}</div>
                  </td>
                  <td className={tableTdCls}>
                    <div className="font-medium">{p.department}</div>
                    <div className="text-[11px] text-slate-500">{p.lineName} · {p.shift}</div>
                  </td>
                  <td className={tableTdCls}>{p.color} / {p.size}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{p.targetQty.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{p.actualQty.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums text-slate-500`}>
                    {p.rejectQty} / {p.alterQty} / {p.reworkQty}
                  </td>
                  <td className={`${tableTdCls} font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400`}>
                    {p.goodQty.toLocaleString()}
                  </td>
                  <td className={`${tableTdCls} font-mono tabular-nums font-semibold ${
                    p.efficiencyPercent < 80
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-800 dark:text-slate-100'
                  }`}>
                    {p.efficiencyPercent}%{p.efficiencyPercent < 80 ? ' (Alert)' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order-wise WIP Matrix */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
          Order-wise Work in Progress (WIP) Movement
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Order</th>
                <th className={tableThCls}>Order Qty</th>
                <th className={tableThCls}>Cutting</th>
                <th className={tableThCls}>Sewing</th>
                <th className={tableThCls}>Washing</th>
                <th className={tableThCls}>Packing</th>
                <th className={tableThCls}>WIP (Cut - Pack)</th>
                <th className={tableThCls}>Completion</th>
              </tr>
            </thead>
            <tbody>
              {wipRows.map((w) => (
                <tr key={w.orderCode}>
                  <td className={`${tableTdCls} font-mono font-semibold`}>{w.orderCode} · {w.styleNumber}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{w.orderQty.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{w.cut.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{w.sew.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{w.wash.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{w.pack.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{w.wip.toLocaleString()}</td>
                  <td className={`${tableTdCls} font-mono tabular-nums`}>{w.completionPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Production Modal */}
      <Modal open={modalOpen} title="Log Daily Production Entry" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="prd-order">Order *</label>
            <select id="prd-order" className={inputCls} value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              {state.orders.map((o) => (
                <option key={o.id} value={o.id}>{o.orderCode} — {o.styleNumber} ({o.quantity.toLocaleString()} pcs)</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-dept">Department</label>
            <select id="prd-dept" className={inputCls} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value as ProductionDepartment })}>
              {DEPTS.filter((d) => d !== 'All').map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-line">Production Line</label>
            <input id="prd-line" className={inputCls} value={form.lineName} onChange={(e) => setForm({ ...form, lineName: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-date">Date</label>
            <input id="prd-date" type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-shift">Shift</label>
            <select id="prd-shift" className={inputCls} value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value as typeof form.shift })}>
              <option value="Day Shift">Day Shift</option>
              <option value="Night Shift">Night Shift</option>
              <option value="General">General</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-color">Color</label>
            <input id="prd-color" className={inputCls} value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-size">Size</label>
            <input id="prd-size" className={inputCls} value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-target">Target Qty</label>
            <input id="prd-target" type="number" min={0} className={inputCls} value={form.targetQty} onChange={(e) => setForm({ ...form, targetQty: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="prd-actual">Actual Qty</label>
            <input id="prd-actual" type="number" min={0} className={inputCls} value={form.actualQty} onChange={(e) => setForm({ ...form, actualQty: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className={labelCls} htmlFor="prd-rej">Reject</label>
              <input id="prd-rej" type="number" min={0} className={inputCls} value={form.rejectQty} onChange={(e) => setForm({ ...form, rejectQty: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="prd-alt">Alter</label>
              <input id="prd-alt" type="number" min={0} className={inputCls} value={form.alterQty} onChange={(e) => setForm({ ...form, alterQty: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="prd-rew">Rework</label>
              <input id="prd-rew" type="number" min={0} className={inputCls} value={form.reworkQty} onChange={(e) => setForm({ ...form, reworkQty: Number(e.target.value) })} />
            </div>
          </div>

          <div className={`sm:col-span-2 rounded-lg p-3 text-xs flex items-center justify-between ${
            liveCalc.valid
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-900'
          }`}>
            {liveCalc.valid ? (
              <>
                <span>Good Production: <strong className="font-mono">{liveCalc.goodQty.toLocaleString()} pcs</strong></span>
                <span>Line Efficiency: <strong className="font-mono">{liveCalc.efficiencyPercent}%</strong></span>
              </>
            ) : (
              <span>{liveCalc.error}</span>
            )}
          </div>

          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls} disabled={!liveCalc.valid}>Save Production Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
