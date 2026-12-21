import React, { useMemo, useState } from 'react';
import { Save, Printer } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { CurrencyCode, ProductCategory } from '../types/erp';
import { calculateGarmentCosting, formatMoney } from '../utils/erpCalculations';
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

const PRESETS: Record<string, { label: string; category: ProductCategory; values: Record<string, number> }> = {
  denim: {
    label: 'Denim Pants Template',
    category: 'Denim Pants',
    values: {
      fabricConsumption: 1.55, fabricPrice: 2.65, fabricWastagePercent: 4,
      accessoriesCost: 1.25, cuttingCost: 0.25, sewingCost: 1.15, washingCost: 0.85,
      printingCost: 0, embroideryCost: 0.15, finishingCost: 0.22, packingCost: 0.18,
      transportCost: 0.12, overheadCost: 0.55, subcontractCost: 0, bankChargePercent: 1.2,
      exportCharge: 0.14, otherExpense: 0.08, profitMarginPercent: 14,
    },
  },
  tshirt: {
    label: 'T-Shirt Template',
    category: 'T-Shirt',
    values: {
      fabricConsumption: 0.24, fabricPrice: 5.7, fabricWastagePercent: 5,
      accessoriesCost: 0.28, cuttingCost: 0.08, sewingCost: 0.34, washingCost: 0.06,
      printingCost: 0.12, embroideryCost: 0, finishingCost: 0.06, packingCost: 0.08,
      transportCost: 0.04, overheadCost: 0.16, subcontractCost: 0, bankChargePercent: 1,
      exportCharge: 0.05, otherExpense: 0.02, profitMarginPercent: 13,
    },
  },
  gabardine: {
    label: 'Gabardine Chino Template',
    category: 'Gabardine Pants',
    values: {
      fabricConsumption: 1.48, fabricPrice: 2.4, fabricWastagePercent: 3.5,
      accessoriesCost: 1.05, cuttingCost: 0.22, sewingCost: 1.05, washingCost: 0.45,
      printingCost: 0, embroideryCost: 0, finishingCost: 0.2, packingCost: 0.15,
      transportCost: 0.1, overheadCost: 0.48, subcontractCost: 0, bankChargePercent: 1,
      exportCharge: 0.12, otherExpense: 0.05, profitMarginPercent: 15,
    },
  },
  woven: {
    label: 'Woven Shirt Template',
    category: 'Woven Shirt',
    values: {
      fabricConsumption: 1.65, fabricPrice: 2.15, fabricWastagePercent: 4,
      accessoriesCost: 0.72, cuttingCost: 0.18, sewingCost: 0.92, washingCost: 0.18,
      printingCost: 0, embroideryCost: 0.1, finishingCost: 0.2, packingCost: 0.16,
      transportCost: 0.08, overheadCost: 0.42, subcontractCost: 0, bankChargePercent: 1,
      exportCharge: 0.1, otherExpense: 0.05, profitMarginPercent: 14,
    },
  },
};

export function CostingModule() {
  const { state, saveCostingSheet, notify } = useERP();
  const [styleNumber, setStyleNumber] = useState('ST-DNM-408');
  const [orderCode, setOrderCode] = useState('ORD-2026-101');
  const [category, setCategory] = useState<ProductCategory>('Denim Pants');
  const [stage, setStage] = useState<'Estimated' | 'Revised' | 'Quotation' | 'Actual'>('Estimated');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [orderQty, setOrderQty] = useState(25000);
  const [vals, setVals] = useState(PRESETS.denim.values);

  const calc = useMemo(
    () =>
      calculateGarmentCosting({
        orderQty,
        fabricConsumption: vals.fabricConsumption,
        fabricPrice: vals.fabricPrice,
        fabricWastagePercent: vals.fabricWastagePercent,
        accessoriesCost: vals.accessoriesCost,
        cuttingCost: vals.cuttingCost,
        sewingCost: vals.sewingCost,
        washingCost: vals.washingCost,
        printingCost: vals.printingCost,
        embroideryCost: vals.embroideryCost,
        finishingCost: vals.finishingCost,
        packingCost: vals.packingCost,
        transportCost: vals.transportCost,
        overheadCost: vals.overheadCost,
        subcontractCost: vals.subcontractCost,
        bankChargePercent: vals.bankChargePercent,
        exportCharge: vals.exportCharge,
        otherExpense: vals.otherExpense,
        profitMarginPercent: vals.profitMarginPercent,
      }),
    [orderQty, vals]
  );

  const handleSave = () => {
    if (!styleNumber.trim()) {
      notify('Style number is required.', 'error');
      return;
    }
    saveCostingSheet({
      factoryId: state.factories[0]?.id || 'fac-ashulia-1',
      styleNumber: styleNumber.trim(),
      orderCode,
      category,
      stage,
      orderQty,
      currency,
      ...(vals as {
        fabricConsumption: number; fabricPrice: number; fabricWastagePercent: number;
        accessoriesCost: number; cuttingCost: number; sewingCost: number; washingCost: number;
        printingCost: number; embroideryCost: number; finishingCost: number; packingCost: number;
        transportCost: number; overheadCost: number; subcontractCost: number; bankChargePercent: number;
        exportCharge: number; otherExpense: number; profitMarginPercent: number;
      }),
    });
  };

  const fields: [string, string][] = [
    ['fabricConsumption', 'Fabric Consumption (yds/kg per pc)'],
    ['fabricPrice', 'Fabric Unit Price'],
    ['fabricWastagePercent', 'Fabric Wastage (%)'],
    ['accessoriesCost', 'Accessories / Trims per pc'],
    ['cuttingCost', 'Cutting Cost per pc'],
    ['sewingCost', 'Sewing Cost (CM) per pc'],
    ['washingCost', 'Washing Cost per pc'],
    ['printingCost', 'Printing Cost per pc'],
    ['embroideryCost', 'Embroidery Cost per pc'],
    ['finishingCost', 'Finishing Cost per pc'],
    ['packingCost', 'Packing Cost per pc'],
    ['transportCost', 'Transportation per pc'],
    ['overheadCost', 'Factory Overhead per pc'],
    ['subcontractCost', 'Subcontracting per pc'],
    ['bankChargePercent', 'Bank Charges (%)'],
    ['exportCharge', 'Export Charges per pc'],
    ['otherExpense', 'Other Expense per pc'],
    ['profitMarginPercent', 'Target Profit Margin (%)'],
  ];

  return (
    <div>
      <PageHeader
        title="Automatic Garments Costing"
        subtitle="Template-based FOB costing calculator covering fabric, trims, CM, wash, overhead, bank charges, break-even, and profit margin."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Sheet
            </button>
            <button type="button" className={primaryBtnCls} onClick={handleSave}>
              <Save className="h-3.5 w-3.5" />
              Save Costing Sheet
            </button>
          </>
        }
      />

      {/* Template Switcher */}
      <div className="mb-5 flex flex-wrap gap-2">
        {Object.entries(PRESETS).map(([key, preset]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setCategory(preset.category);
              setVals(preset.values);
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Load {preset.label}
          </button>
        ))}
      </div>

      {/* Live Output Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <KpiCard label="Fabric / pc" value={formatMoney(calc.fabricCostPerPc, currency, 2)} meta="Incl. wastage" />
        <KpiCard label="CM & Mfg / pc" value={formatMoney(calc.manufacturingCostPerPc, currency, 2)} meta={`Trims ${formatMoney(calc.accessoriesCostPerPc, currency, 2)}`} />
        <KpiCard label="Break-Even Cost / pc" value={formatMoney(calc.breakEvenPrice, currency, 2)} meta="Total cost per garment" tone="warning" />
        <KpiCard label="Suggested FOB / pc" value={formatMoney(calc.suggestedFobPrice, currency, 2)} meta={`Markup ${calc.markupPercent}%`} tone="positive" />
        <KpiCard label="Est. Order Profit" value={formatMoney(calc.estimatedOrderProfit, currency, 0)} meta={`Rev ${formatMoney(calc.totalOrderRevenue, currency, 0)}`} tone="positive" />
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <label className={labelCls} htmlFor="cst-style">Style Number</label>
            <input id="cst-style" className={inputCls} value={styleNumber} onChange={(e) => setStyleNumber(e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="cst-order">Linked Order</label>
            <select id="cst-order" className={inputCls} value={orderCode} onChange={(e) => setOrderCode(e.target.value)}>
              {state.orders.map((o) => <option key={o.id} value={o.orderCode}>{o.orderCode}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="cst-stage">Costing Stage</label>
            <select id="cst-stage" className={inputCls} value={stage} onChange={(e) => setStage(e.target.value as typeof stage)}>
              <option value="Estimated">Estimated</option>
              <option value="Revised">Revised</option>
              <option value="Quotation">Buyer Quotation</option>
              <option value="Actual">Actual Final</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="cst-qty">Order Qty (pcs)</label>
            <input id="cst-qty" type="number" min={1} className={inputCls} value={orderQty} onChange={(e) => setOrderQty(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelCls} htmlFor="cst-cur">Currency</label>
            <select id="cst-cur" className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="BDT">BDT (৳)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {fields.map(([key, label]) => (
            <div key={key}>
              <label className={labelCls} htmlFor={`cst-${key}`}>{label}</label>
              <input
                id={`cst-${key}`}
                type="number"
                step="0.01"
                min={0}
                className={`${inputCls} font-mono`}
                value={vals[key]}
                onChange={(e) => setVals((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Saved Costing History */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
          Saved Costing Sheets ({state.costingSheets.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Date</th>
                <th className={tableThCls}>Style / Order</th>
                <th className={tableThCls}>Stage</th>
                <th className={tableThCls}>Qty</th>
                <th className={tableThCls}>Cost / pc</th>
                <th className={tableThCls}>FOB / pc</th>
                <th className={tableThCls}>Est. Profit</th>
              </tr>
            </thead>
            <tbody>
              {state.costingSheets.map((s) => {
                const r = calculateGarmentCosting(s);
                return (
                  <tr key={s.id}>
                    <td className={`${tableTdCls} font-mono`}>{s.date}</td>
                    <td className={tableTdCls}><span className="font-semibold">{s.styleNumber}</span> · {s.orderCode || '-'}</td>
                    <td className={tableTdCls}>{s.stage}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{s.orderQty.toLocaleString()}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{formatMoney(r.totalCostPerPiece, s.currency, 2)}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{formatMoney(r.suggestedFobPrice, s.currency, 2)}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums text-emerald-700 dark:text-emerald-400`}>{formatMoney(r.estimatedOrderProfit, s.currency, 0)}</td>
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
