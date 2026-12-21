import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { exportToCSV, calculateDefectPercent } from '../utils/erpCalculations';
import { PageHeader, secondaryBtnCls, primaryBtnCls, tableTdCls, tableThCls } from '../components/ui/ERPPrimitives';

type ReportType =
  | 'orders'
  | 'production'
  | 'fabric_stock'
  | 'accessories_stock'
  | 'buyers'
  | 'quality'
  | 'payroll'
  | 'shipments'
  | 'pnl';

const REPORT_LIST: { id: ReportType; label: string }[] = [
  { id: 'orders', label: 'Order Report' },
  { id: 'production', label: 'Production Report' },
  { id: 'fabric_stock', label: 'Fabric Stock Report' },
  { id: 'accessories_stock', label: 'Accessories Stock' },
  { id: 'buyers', label: 'Buyer & Receivables' },
  { id: 'quality', label: 'Quality & Defect Report' },
  { id: 'payroll', label: 'Salary & Payroll Report' },
  { id: 'shipments', label: 'Shipment & CBM Report' },
  { id: 'pnl', label: 'Profit & Loss Report' },
];

export function ReportsModule() {
  const { state, fmt } = useERP();
  const [selected, setSelected] = useState<ReportType>('orders');

  const getTableData = (): { headers: string[]; rows: (string | number)[][] } => {
    switch (selected) {
      case 'orders':
        return {
          headers: ['Order ID', 'Buyer', 'Style', 'Category', 'Qty', 'Total Value', 'Shipment', 'Status'],
          rows: state.orders.map((o) => [o.orderCode, o.buyerName, o.styleNumber, o.category, o.quantity, fmt(o.totalValue, o.currency), o.shipmentDate, o.status]),
        };
      case 'production':
        return {
          headers: ['Date', 'Order', 'Dept', 'Line', 'Target', 'Good', 'Reject', 'Eff %'],
          rows: state.productionEntries.map((p) => [p.date, p.orderCode, p.department, p.lineName, p.targetQty, p.goodQty, p.rejectQty, `${p.efficiencyPercent}%`]),
        };
      case 'fabric_stock':
        return {
          headers: ['Code', 'Fabric', 'Category', 'Lot', 'Available', 'Reserved', 'Unit', 'Valuation'],
          rows: state.inventoryItems.filter((i) => i.itemType === 'Fabric').map((i) => [i.itemCode, i.name, i.category, i.lotNo || '-', i.availableQty, i.reservedQty, i.unit, fmt(i.availableQty * i.unitPrice, 'BDT')]),
        };
      case 'accessories_stock':
        return {
          headers: ['Code', 'Accessory', 'Category', 'Available', 'Reorder', 'Unit', 'Valuation'],
          rows: state.inventoryItems.filter((i) => i.itemType === 'Accessories').map((i) => [i.itemCode, i.name, i.category, i.availableQty, i.reorderLevel, i.unit, fmt(i.availableQty * i.unitPrice, 'BDT')]),
        };
      case 'buyers':
        return {
          headers: ['Company', 'Contact', 'Country', 'Payment Terms', 'Outstanding'],
          rows: state.buyers.map((b) => [b.companyName, b.contactPerson, b.country, b.paymentTerms, fmt(b.outstandingBalance, b.currency)]),
        };
      case 'quality':
        return {
          headers: ['Inspection', 'Order', 'Stage', 'Sample', 'Defects', 'Defect %', 'Result'],
          rows: state.qualityInspections.map((q) => [
            q.inspectionNo, q.orderCode, q.stage, q.sampleQty,
            q.criticalDefects + q.majorDefects + q.minorDefects,
            `${calculateDefectPercent(q.criticalDefects, q.majorDefects, q.minorDefects, q.sampleQty)}%`,
            q.result,
          ]),
        };
      case 'payroll':
        return {
          headers: ['Month', 'Emp ID', 'Employee', 'Gross', 'OT', 'Net Payable', 'Status'],
          rows: state.payroll.map((p) => [p.month, p.empCode, p.employeeName, fmt(p.grossSalary, 'BDT'), fmt(p.overtimeAmount, 'BDT'), fmt(p.netPayable, 'BDT'), p.status]),
        };
      case 'shipments':
        return {
          headers: ['Shipment', 'Order', 'Buyer', 'Cartons', 'Shipped Qty', 'CBM', 'Status'],
          rows: state.shipments.map((s) => [s.shipmentNo, s.orderCode, s.buyerName, s.cartonCount, s.qtyShipped, s.cbm, s.status]),
        };
      case 'pnl':
        return {
          headers: ['Code', 'Account', 'Type', 'Balance'],
          rows: state.accounts.map((a) => [a.code, a.name, a.type, fmt(a.balance, 'BDT')]),
        };
    }
  };

  const { headers, rows } = getTableData();

  return (
    <div>
      {state.company.logoUrl && (
        <div className="hidden print:flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-300">
          <img
            src={state.company.logoUrl}
            alt={`${state.company.shortName} logo`}
            className="h-14 w-auto object-contain rounded"
          />
          <div className="text-right text-xs text-slate-600">
            <div className="font-bold text-slate-900">{state.company.name}</div>
            <div>{state.company.tagline}</div>
            <div>{state.company.address}</div>
          </div>
        </div>
      )}

      <PageHeader
        title="Reports & Analytics"
        subtitle="Exportable operational, inventory, HR, quality, shipment, and financial reports generated from live ERP records."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
            <button
              type="button"
              className={primaryBtnCls}
              onClick={() =>
                exportToCSV(
                  `${state.company.shortName.toLowerCase().replace(/\s+/g, '-')}-${selected}-report.csv`,
                  headers,
                  rows
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5 no-print">
        {REPORT_LIST.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelected(r.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              selected === r.id
                ? 'bg-navy-800 text-white border-navy-800 dark:bg-sky-600 dark:border-sky-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-sm font-semibold">
            {REPORT_LIST.find((r) => r.id === selected)?.label}
          </span>
          <span className="text-xs text-slate-500 font-mono">{rows.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                {headers.map((h) => <th key={h} className={tableThCls}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j} className={`${tableTdCls} ${j > 1 ? 'font-mono tabular-nums' : ''}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
