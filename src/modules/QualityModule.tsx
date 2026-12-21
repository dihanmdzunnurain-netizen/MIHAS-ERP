import React, { useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { QualityInspection } from '../types/erp';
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
import { calculateDefectPercent, exportToCSV } from '../utils/erpCalculations';

export function QualityModule() {
  const { state, addQualityInspection } = useERP();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    orderId: state.orders[0]?.id || '',
    stage: 'Inline' as QualityInspection['stage'],
    date: '2026-12-21',
    lotQty: 2000,
    sampleQty: 125,
    criticalDefects: 0,
    majorDefects: 2,
    minorDefects: 4,
    alterQty: 4,
    rejectQty: 1,
    aqlLevel: 'AQL 2.5 / 4.0',
    result: 'Pass' as QualityInspection['result'],
    correctiveAction: '',
    inspector: 'Salma Begum',
  });

  const defectPct = calculateDefectPercent(form.criticalDefects, form.majorDefects, form.minorDefects, form.sampleQty);

  const totalSamples = state.qualityInspections.reduce((s, q) => s + q.sampleQty, 0);
  const totalDefects = state.qualityInspections.reduce((s, q) => s + q.criticalDefects + q.majorDefects + q.minorDefects, 0);
  const avgDefectRate = totalSamples > 0 ? Math.round((totalDefects / totalSamples) * 10000) / 100 : 0;
  const passCount = state.qualityInspections.filter((q) => q.result === 'Pass').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.id === form.orderId) || state.orders[0];
    if (!order) return;
    addQualityInspection({
      factoryId: order.factoryId,
      orderId: order.id,
      orderCode: order.orderCode,
      styleNumber: order.styleNumber,
      stage: form.stage,
      date: form.date,
      lotQty: form.lotQty,
      sampleQty: form.sampleQty,
      criticalDefects: form.criticalDefects,
      majorDefects: form.majorDefects,
      minorDefects: form.minorDefects,
      alterQty: form.alterQty,
      rejectQty: form.rejectQty,
      aqlLevel: form.aqlLevel,
      result: form.result,
      correctiveAction: form.correctiveAction || 'No corrective action required.',
      inspector: form.inspector,
    });
    setModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Quality Control & AQL Inspections"
        subtitle="Four-point fabric inspection, cutting, inline, endline, washing, finishing, and final AQL defect tracking."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'quality-inspections.csv',
                  ['Inspection No', 'Date', 'Order', 'Stage', 'Lot Qty', 'Sample', 'Critical', 'Major', 'Minor', 'Defect %', 'Result'],
                  state.qualityInspections.map((q) => [
                    q.inspectionNo, q.date, q.orderCode, q.stage, q.lotQty, q.sampleQty,
                    q.criticalDefects, q.majorDefects, q.minorDefects,
                    calculateDefectPercent(q.criticalDefects, q.majorDefects, q.minorDefects, q.sampleQty), q.result,
                  ])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Log Inspection
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total Inspections" value={state.qualityInspections.length} meta="All checkpoints" />
        <KpiCard label="Pass Rate" value={`${state.qualityInspections.length ? Math.round((passCount / state.qualityInspections.length) * 100) : 0}%`} meta={`${passCount} passed`} tone="positive" />
        <KpiCard label="Overall Defect %" value={`${avgDefectRate}%`} meta={`${totalDefects} defects / ${totalSamples} checked`} tone={avgDefectRate <= 2.5 ? 'positive' : 'warning'} />
        <KpiCard label="Critical Defects" value={state.qualityInspections.reduce((s, q) => s + q.criticalDefects, 0)} meta="Zero-tolerance metric" />
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>ID / Date</th>
                <th className={tableThCls}>Order / Style</th>
                <th className={tableThCls}>Stage / AQL</th>
                <th className={tableThCls}>Lot / Sample</th>
                <th className={tableThCls}>Crit / Maj / Min</th>
                <th className={tableThCls}>Defect %</th>
                <th className={tableThCls}>Result</th>
                <th className={tableThCls}>Corrective Action</th>
              </tr>
            </thead>
            <tbody>
              {state.qualityInspections.map((q) => {
                const pct = calculateDefectPercent(q.criticalDefects, q.majorDefects, q.minorDefects, q.sampleQty);
                return (
                  <tr key={q.id}>
                    <td className={tableTdCls}>
                      <div className="font-mono font-semibold">{q.inspectionNo}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{q.date}</div>
                    </td>
                    <td className={tableTdCls}>{q.orderCode} · {q.styleNumber}</td>
                    <td className={tableTdCls}>
                      <div className="font-medium">{q.stage}</div>
                      <div className="text-[11px] text-slate-500">{q.aqlLevel}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{q.lotQty.toLocaleString()} / {q.sampleQty}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{q.criticalDefects} / {q.majorDefects} / {q.minorDefects}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{pct}%</td>
                    <td className={tableTdCls}><StatusText status={q.result} /></td>
                    <td className={`${tableTdCls} max-w-xs truncate`}>{q.correctiveAction}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Log Quality Inspection" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls} htmlFor="qc-order">Order</label>
            <select id="qc-order" className={inputCls} value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              {state.orders.map((o) => <option key={o.id} value={o.id}>{o.orderCode} ({o.styleNumber})</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="qc-stage">Inspection Stage</label>
            <select id="qc-stage" className={inputCls} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as QualityInspection['stage'] })}>
              {['Fabric 4-Point', 'Cutting', 'Inline', 'Endline', 'Washing', 'Finishing', 'Final AQL'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="qc-lot">Lot Qty</label>
            <input id="qc-lot" type="number" min={1} className={inputCls} value={form.lotQty} onChange={(e) => setForm({ ...form, lotQty: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="qc-sample">Sample Qty</label>
            <input id="qc-sample" type="number" min={1} className={inputCls} value={form.sampleQty} onChange={(e) => setForm({ ...form, sampleQty: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className={labelCls} htmlFor="qc-crit">Critical</label>
              <input id="qc-crit" type="number" min={0} className={inputCls} value={form.criticalDefects} onChange={(e) => setForm({ ...form, criticalDefects: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="qc-maj">Major</label>
              <input id="qc-maj" type="number" min={0} className={inputCls} value={form.majorDefects} onChange={(e) => setForm({ ...form, majorDefects: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="qc-min">Minor</label>
              <input id="qc-min" type="number" min={0} className={inputCls} value={form.minorDefects} onChange={(e) => setForm({ ...form, minorDefects: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="qc-res">Inspection Result</label>
            <select id="qc-res" className={inputCls} value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value as QualityInspection['result'] })}>
              <option value="Pass">Pass</option>
              <option value="Conditional">Conditional</option>
              <option value="Fail">Fail</option>
            </select>
          </div>
          <div className="flex items-end pb-2 text-xs font-mono">
            Computed Defect Rate: <strong className="ml-1.5">{defectPct}%</strong>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="qc-capa">Corrective Action</label>
            <input id="qc-capa" className={inputCls} value={form.correctiveAction} onChange={(e) => setForm({ ...form, correctiveAction: e.target.value })} placeholder="Document root cause and fix" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Inspection</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
