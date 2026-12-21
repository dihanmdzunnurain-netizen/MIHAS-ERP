import React, { useMemo, useState } from 'react';
import { Save, Download, Printer } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { FabricCategory, ProductCategory } from '../types/erp';
import { calculateFabricBooking, exportToCSV } from '../utils/erpCalculations';
import {
  inputCls,
  KpiCard,
  labelCls,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';

export function FabricBookingModule() {
  const { state, fmt, saveFabricBooking } = useERP();
  const [form, setForm] = useState({
    orderId: state.orders[0]?.id || '',
    fabricType: 'Denim' as FabricCategory,
    fabricWidthInches: 58,
    fabricUnit: 'yds' as 'yds' | 'mtr' | 'kg',
    orderQty: 25000,
    markerLength: 5.4,
    piecesPerMarker: 4,
    markerEfficiencyPercent: 86,
    useApprovedConsumption: false,
    approvedConsumptionPerPc: 1.55,
    allowanceAlreadyIncluded: false,
    shrinkagePercent: 2.5,
    wastagePercent: 3.0,
    existingStockQty: 14200,
    unitPrice: 315,
    cadFileName: 'ST-DNM-408_Marker_58in.plt',
    colorRatioSummary: 'Dark Indigo 50% / Mid Vintage 50%',
    sizeRatioSummary: '30:32:34 = 1:2:2',
  });

  const calc = useMemo(
    () =>
      calculateFabricBooking({
        orderQty: form.orderQty,
        markerLength: form.markerLength,
        piecesPerMarker: form.piecesPerMarker,
        markerEfficiencyPercent: form.markerEfficiencyPercent,
        approvedConsumptionPerPc: form.useApprovedConsumption ? form.approvedConsumptionPerPc : null,
        allowanceAlreadyIncluded: form.allowanceAlreadyIncluded,
        shrinkagePercent: form.shrinkagePercent,
        wastagePercent: form.wastagePercent,
        existingStockQty: form.existingStockQty,
        unitPrice: form.unitPrice,
        fabricUnit: form.fabricUnit,
      }),
    [form]
  );

  const selectedOrder = state.orders.find((o) => o.id === form.orderId) || state.orders[0];

  const handleSave = () => {
    if (!selectedOrder) return;
    saveFabricBooking({
      factoryId: selectedOrder.factoryId,
      orderId: selectedOrder.id,
      orderCode: selectedOrder.orderCode,
      styleNumber: selectedOrder.styleNumber,
      category: selectedOrder.category as ProductCategory,
      fabricType: form.fabricType,
      fabricWidthInches: form.fabricWidthInches,
      fabricUnit: form.fabricUnit,
      orderQty: form.orderQty,
      markerLength: form.markerLength,
      piecesPerMarker: form.piecesPerMarker,
      markerEfficiencyPercent: form.markerEfficiencyPercent,
      approvedConsumptionPerPc: form.useApprovedConsumption ? form.approvedConsumptionPerPc : null,
      allowanceAlreadyIncluded: form.allowanceAlreadyIncluded,
      shrinkagePercent: form.shrinkagePercent,
      wastagePercent: form.wastagePercent,
      existingStockQty: form.existingStockQty,
      unitPrice: form.unitPrice,
      cadFileName: form.cadFileName,
      colorRatioSummary: form.colorRatioSummary,
      sizeRatioSummary: form.sizeRatioSummary,
      status: 'Booked',
    });
  };

  return (
    <div>
      <PageHeader
        title="Fabric Consumption & Bulk Booking"
        subtitle="CAD marker-based consumption calculator with double-count allowance guard, unit conversion (yds ↔ mtr), and bulk booking sheets."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'fabric-booking-sheet.csv',
                  ['Booking No', 'Order', 'Style', 'Fabric', 'Order Qty', 'Gross Req', 'Stock', 'Net Booking', 'Unit', 'Est Cost (BDT)'],
                  state.fabricBookings.map((b) => {
                    const r = calculateFabricBooking(b);
                    return [b.bookingNo, b.orderCode, b.styleNumber, b.fabricType, b.orderQty, r.totalGrossRequirement, b.existingStockQty, r.additionalPurchaseQty, b.fabricUnit, r.totalBookingCost];
                  })
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export Sheet
            </button>
            <button type="button" className={secondaryBtnCls} onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button type="button" className={primaryBtnCls} onClick={handleSave}>
              <Save className="h-3.5 w-3.5" />
              Save Bulk Booking
            </button>
          </>
        }
      />

      {/* Computed Results Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <KpiCard label="Consumption / pc" value={`${calc.effectiveConsumptionPerPc} ${form.fabricUnit}`} meta={`Base ${calc.baseConsumptionPerPc}`} />
        <KpiCard label="Gross Requirement" value={`${calc.totalGrossRequirement.toLocaleString()} ${form.fabricUnit}`} meta={`+${calc.shrinkageAndWastageQty.toLocaleString()} allowance`} />
        <KpiCard label="Unit Conversion" value={form.fabricUnit === 'yds' ? `${calc.convertedYdsToMtr.toLocaleString()} mtr` : form.fabricUnit === 'mtr' ? `${calc.convertedMtrToYds.toLocaleString()} yds` : `${form.orderQty.toLocaleString()} pcs`} meta="Validated factor 0.9144" />
        <KpiCard label="Net Purchase Needed" value={`${calc.additionalPurchaseQty.toLocaleString()} ${form.fabricUnit}`} meta={`After ${form.existingStockQty.toLocaleString()} stock`} tone="warning" />
        <KpiCard label="Booking Cost (BDT)" value={fmt(calc.totalBookingCost, 'BDT')} meta={`@ ৳${form.unitPrice}/${form.fabricUnit}`} tone="positive" />
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelCls} htmlFor="fb-order">Order</label>
            <select
              id="fb-order"
              className={inputCls}
              value={form.orderId}
              onChange={(e) => {
                const ord = state.orders.find((o) => o.id === e.target.value);
                setForm((p) => ({ ...p, orderId: e.target.value, orderQty: ord?.quantity || p.orderQty }));
              }}
            >
              {state.orders.map((o) => <option key={o.id} value={o.id}>{o.orderCode} ({o.styleNumber})</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-type">Fabric Type</label>
            <select id="fb-type" className={inputCls} value={form.fabricType} onChange={(e) => setForm({ ...form, fabricType: e.target.value as FabricCategory })}>
              {['Denim', 'Gabardine', 'Twill', 'Single Jersey', 'Rib', 'Woven', 'Fleece', 'Pocketing', 'Interlining'].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-unit">Fabric Unit</label>
            <select id="fb-unit" className={inputCls} value={form.fabricUnit} onChange={(e) => setForm({ ...form, fabricUnit: e.target.value as 'yds' | 'mtr' | 'kg' })}>
              <option value="yds">Yards (yds)</option>
              <option value="mtr">Meters (mtr)</option>
              <option value="kg">Kilograms (kg)</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-qty">Order Quantity (pcs)</label>
            <input id="fb-qty" type="number" min={1} className={`${inputCls} font-mono`} value={form.orderQty} onChange={(e) => setForm({ ...form, orderQty: Number(e.target.value) })} />
          </div>

          <div>
            <label className={labelCls} htmlFor="fb-marker-len">CAD Marker Length ({form.fabricUnit})</label>
            <input id="fb-marker-len" type="number" step="0.01" className={`${inputCls} font-mono`} value={form.markerLength} onChange={(e) => setForm({ ...form, markerLength: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-pieces">Pieces per Marker</label>
            <input id="fb-pieces" type="number" min={1} className={`${inputCls} font-mono`} value={form.piecesPerMarker} onChange={(e) => setForm({ ...form, piecesPerMarker: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-eff">Marker Efficiency (%)</label>
            <input id="fb-eff" type="number" min={50} max={100} className={`${inputCls} font-mono`} value={form.markerEfficiencyPercent} onChange={(e) => setForm({ ...form, markerEfficiencyPercent: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-width">Fabric Width (in)</label>
            <input id="fb-width" type="number" min={20} className={`${inputCls} font-mono`} value={form.fabricWidthInches} onChange={(e) => setForm({ ...form, fabricWidthInches: Number(e.target.value) })} />
          </div>

          <div>
            <label className={labelCls} htmlFor="fb-shrink">Shrinkage Allowance (%)</label>
            <input id="fb-shrink" type="number" step="0.1" min={0} className={`${inputCls} font-mono`} value={form.shrinkagePercent} onChange={(e) => setForm({ ...form, shrinkagePercent: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-waste">Wastage (%)</label>
            <input id="fb-waste" type="number" step="0.1" min={0} className={`${inputCls} font-mono`} value={form.wastagePercent} onChange={(e) => setForm({ ...form, wastagePercent: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-stock">Existing Available Stock</label>
            <input id="fb-stock" type="number" min={0} className={`${inputCls} font-mono`} value={form.existingStockQty} onChange={(e) => setForm({ ...form, existingStockQty: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="fb-price">Unit Price (BDT)</label>
            <input id="fb-price" type="number" min={0} className={`${inputCls} font-mono`} value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} />
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-6 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.useApprovedConsumption}
              onChange={(e) => setForm({ ...form, useApprovedConsumption: e.target.checked })}
            />
            <span>Override with Approved Consumption/pc</span>
          </label>
          {form.useApprovedConsumption && (
            <input
              type="number"
              step="0.01"
              aria-label="Approved consumption per piece"
              className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-mono"
              value={form.approvedConsumptionPerPc}
              onChange={(e) => setForm({ ...form, approvedConsumptionPerPc: Number(e.target.value) })}
            />
          )}
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.allowanceAlreadyIncluded}
              onChange={(e) => setForm({ ...form, allowanceAlreadyIncluded: e.target.checked })}
            />
            <span>Allowances already included (prevent double-counting)</span>
          </label>
        </div>
      </div>

      {/* Saved Bookings Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
          Bulk Fabric Bookings ({state.fabricBookings.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Booking No</th>
                <th className={tableThCls}>Order / Style</th>
                <th className={tableThCls}>Fabric</th>
                <th className={tableThCls}>Gross Req</th>
                <th className={tableThCls}>Existing Stock</th>
                <th className={tableThCls}>Additional Buy</th>
                <th className={tableThCls}>Booking Cost</th>
                <th className={tableThCls}>CAD File</th>
              </tr>
            </thead>
            <tbody>
              {state.fabricBookings.map((b) => {
                const r = calculateFabricBooking(b);
                return (
                  <tr key={b.id}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{b.bookingNo}</td>
                    <td className={tableTdCls}>{b.orderCode} · {b.styleNumber}</td>
                    <td className={tableTdCls}>{b.fabricType} ({b.fabricWidthInches}")</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{r.totalGrossRequirement.toLocaleString()} {b.fabricUnit}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{b.existingStockQty.toLocaleString()} {b.fabricUnit}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{r.additionalPurchaseQty.toLocaleString()} {b.fabricUnit}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(r.totalBookingCost, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono text-[11px]`}>{b.cadFileName || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
