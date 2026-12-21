import React, { useMemo, useState } from 'react';
import { Plus, Printer, CheckSquare, Square } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { calculateCartonCBM } from '../utils/erpCalculations';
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

export function ShipmentModule() {
  const { state, addShipment, toggleShipmentDoc } = useERP();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    orderId: state.orders[0]?.id || '',
    vesselOrFlight: 'MAERSK CHITTAGONG V.450',
    portOfDischarge: 'Rotterdam, Netherlands',
    shipmentDate: '2026-12-28',
    cartonCount: 250,
    qtyShipped: 10000,
    netWeightKg: 4200,
    grossWeightKg: 4650,
    cartonLengthCm: 60,
    cartonWidthCm: 40,
    cartonHeightCm: 40,
  });

  const liveCbm = useMemo(
    () => calculateCartonCBM(form.cartonLengthCm, form.cartonWidthCm, form.cartonHeightCm, form.cartonCount),
    [form.cartonCount, form.cartonHeightCm, form.cartonLengthCm, form.cartonWidthCm]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.id === form.orderId);
    if (!order) return;
    addShipment({
      factoryId: order.factoryId,
      orderId: order.id,
      orderCode: order.orderCode,
      buyerName: order.buyerName,
      styleNumber: order.styleNumber,
      invoiceNo: `CI-BSAL-2026-${60 + state.shipments.length}`,
      proformaNo: `PI-BSAL-2026-${35 + state.shipments.length}`,
      challanNo: `DC-${Date.now().toString().slice(-4)}`,
      vesselOrFlight: form.vesselOrFlight,
      portOfDischarge: form.portOfDischarge,
      shipmentDate: form.shipmentDate,
      cartonCount: form.cartonCount,
      qtyShipped: form.qtyShipped,
      orderQtyTotal: order.quantity,
      netWeightKg: form.netWeightKg,
      grossWeightKg: form.grossWeightKg,
      cartonLengthCm: form.cartonLengthCm,
      cartonWidthCm: form.cartonWidthCm,
      cartonHeightCm: form.cartonHeightCm,
      cbm: liveCbm,
      inspectionPassed: true,
      docsChecklist: {
        packingList: true,
        commercialInvoice: true,
        billOfLading: false,
        certificateOfOrigin: false,
        gspForm: false,
      },
      status: 'Planned',
    });
    setModalOpen(false);
  };

  const totalCbm = state.shipments.reduce((s, x) => s + x.cbm, 0);
  const totalCartons = state.shipments.reduce((s, x) => s + x.cartonCount, 0);

  return (
    <div>
      <PageHeader
        title="Shipment & Commercial Export"
        subtitle="Packing lists, carton CBM calculation, commercial/proforma invoices, delivery challans, partial shipments, and export document checklist."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Packing List
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Plan Shipment
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total Shipments" value={state.shipments.length} meta="Active & in transit" />
        <KpiCard label="Total Cartons" value={totalCartons.toLocaleString()} meta="Export master cartons" />
        <KpiCard label="Total Volume (CBM)" value={`${totalCbm.toFixed(2)} m³`} meta="L×W×H cm ÷ 1,000,000" tone="positive" />
        <KpiCard label="Total Gross Weight" value={`${state.shipments.reduce((s, x) => s + x.grossWeightKg, 0).toLocaleString()} kg`} meta="Net + carton tare" />
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Shipment / Invoice</th>
                <th className={tableThCls}>Order / Buyer</th>
                <th className={tableThCls}>Vessel &amp; Port</th>
                <th className={tableThCls}>Shipped / Remaining</th>
                <th className={tableThCls}>Cartons / CBM</th>
                <th className={tableThCls}>Net / Gross kg</th>
                <th className={tableThCls}>Export Checklist</th>
                <th className={tableThCls}>Status</th>
              </tr>
            </thead>
            <tbody>
              {state.shipments.map((s) => {
                const rem = Math.max(0, s.orderQtyTotal - s.qtyShipped);
                return (
                  <tr key={s.id}>
                    <td className={tableTdCls}>
                      <div className="font-mono font-semibold">{s.shipmentNo}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{s.invoiceNo}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div className="font-semibold">{s.buyerName}</div>
                      <div className="text-[11px] text-slate-500">{s.orderCode} · {s.styleNumber}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{s.vesselOrFlight}</div>
                      <div className="text-[11px] text-slate-500">{s.portOfDischarge}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>
                      <div>{s.qtyShipped.toLocaleString()} shipped</div>
                      <div className="text-[11px] text-slate-500">{rem.toLocaleString()} remaining</div>
                    </td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>
                      {s.cartonCount} ctns · <strong>{s.cbm} CBM</strong>
                    </td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>
                      {s.netWeightKg.toLocaleString()} / {s.grossWeightKg.toLocaleString()}
                    </td>
                    <td className={tableTdCls}>
                      <div className="flex flex-col gap-1">
                        {([
                          ['packingList', 'Packing List'],
                          ['commercialInvoice', 'Comm. Invoice'],
                          ['billOfLading', 'Bill of Lading'],
                          ['certificateOfOrigin', 'Cert. of Origin'],
                        ] as const).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleShipmentDoc(s.id, key)}
                            className="inline-flex items-center gap-1.5 text-[11px] text-left cursor-pointer"
                          >
                            {s.docsChecklist[key] ? (
                              <CheckSquare className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <Square className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            )}
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className={tableTdCls}><StatusText status={s.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Plan Export Shipment & Packing List" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="shp-ord">Order</label>
            <select id="shp-ord" className={inputCls} value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              {state.orders.map((o) => <option key={o.id} value={o.id}>{o.orderCode} — {o.buyerName} ({o.quantity.toLocaleString()} pcs)</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="shp-vessel">Vessel / Flight</label>
            <input id="shp-vessel" className={inputCls} value={form.vesselOrFlight} onChange={(e) => setForm({ ...form, vesselOrFlight: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="shp-port">Port of Discharge</label>
            <input id="shp-port" className={inputCls} value={form.portOfDischarge} onChange={(e) => setForm({ ...form, portOfDischarge: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="shp-date">Ex-Factory / ETD</label>
            <input id="shp-date" type="date" className={inputCls} value={form.shipmentDate} onChange={(e) => setForm({ ...form, shipmentDate: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="shp-qty">Qty Shipped (pcs)</label>
            <input id="shp-qty" type="number" min={1} className={inputCls} value={form.qtyShipped} onChange={(e) => setForm({ ...form, qtyShipped: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-4 gap-2 sm:col-span-2">
            <div>
              <label className={labelCls} htmlFor="shp-ctn">Cartons</label>
              <input id="shp-ctn" type="number" min={1} className={inputCls} value={form.cartonCount} onChange={(e) => setForm({ ...form, cartonCount: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="shp-l">L (cm)</label>
              <input id="shp-l" type="number" min={1} className={inputCls} value={form.cartonLengthCm} onChange={(e) => setForm({ ...form, cartonLengthCm: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="shp-w">W (cm)</label>
              <input id="shp-w" type="number" min={1} className={inputCls} value={form.cartonWidthCm} onChange={(e) => setForm({ ...form, cartonWidthCm: Number(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="shp-h">H (cm)</label>
              <input id="shp-h" type="number" min={1} className={inputCls} value={form.cartonHeightCm} onChange={(e) => setForm({ ...form, cartonHeightCm: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="shp-nw">Net Weight (kg)</label>
            <input id="shp-nw" type="number" min={0} className={inputCls} value={form.netWeightKg} onChange={(e) => setForm({ ...form, netWeightKg: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="shp-gw">Gross Weight (kg)</label>
            <input id="shp-gw" type="number" min={0} className={inputCls} value={form.grossWeightKg} onChange={(e) => setForm({ ...form, grossWeightKg: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3 flex items-center justify-between text-xs">
            <span>Calculated Export Volume</span>
            <strong className="font-mono text-sm">{liveCbm} CBM</strong>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Schedule Shipment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
