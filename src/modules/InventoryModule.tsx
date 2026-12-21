import React, { useMemo, useState } from 'react';
import { Plus, ArrowRightLeft, Download } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { AccessoryCategory, FabricCategory, StockTxType } from '../types/erp';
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
import { exportToCSV } from '../utils/erpCalculations';

export function InventoryModule() {
  const { state, fmt, addInventoryItem, recordStockTransaction, globalSearch, notify } = useERP();
  const [tab, setTab] = useState<'items' | 'ledger'>('items');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Fabric' | 'Accessories'>('All');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);

  const [txForm, setTxForm] = useState({
    itemId: state.inventoryItems[0]?.id || '',
    txType: 'ISSUE' as StockTxType,
    quantity: 100,
    reference: '',
    orderCode: state.orders[0]?.orderCode || '',
    note: '',
  });

  const [itemForm, setItemForm] = useState({
    factoryId: state.factories[0]?.id || 'fac-ashulia-1',
    itemCode: '',
    itemType: 'Fabric' as 'Fabric' | 'Accessories',
    category: 'Denim' as FabricCategory | AccessoryCategory,
    name: '',
    supplierId: state.suppliers[0]?.id || '',
    color: '',
    gsmOrOz: '',
    unit: 'yds',
    unitPrice: 280,
    warehouseLocation: 'Ashulia Rack A-01',
    availableQty: 1000,
    reorderLevel: 500,
  });

  const filteredItems = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.inventoryItems.filter((it) => {
      if (state.activeFactoryId !== 'all' && it.factoryId !== state.activeFactoryId) return false;
      if (typeFilter !== 'All' && it.itemType !== typeFilter) return false;
      if (!q) return true;
      return `${it.itemCode} ${it.name} ${it.category} ${it.color} ${it.supplierName} ${it.lotNo || ''}`.toLowerCase().includes(q);
    });
  }, [globalSearch, state.activeFactoryId, state.inventoryItems, typeFilter]);

  const totalValuation = useMemo(
    () => filteredItems.reduce((s, i) => s + i.availableQty * i.unitPrice, 0),
    [filteredItems]
  );
  const lowCount = useMemo(
    () => filteredItems.filter((i) => i.availableQty <= i.reorderLevel).length,
    [filteredItems]
  );

  const handleStockTx = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordStockTransaction(txForm);
    if (!res.ok) {
      notify(res.error || 'Transaction rejected.', 'error');
      return;
    }
    setTxModalOpen(false);
    setTxForm((p) => ({ ...p, reference: '', note: '', quantity: 100 }));
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const sup = state.suppliers.find((s) => s.id === itemForm.supplierId);
    if (!itemForm.name.trim() || !itemForm.itemCode.trim()) {
      notify('Item code and name are required.', 'error');
      return;
    }
    addInventoryItem({
      ...itemForm,
      supplierName: sup?.name || 'Local Supplier',
      openingQty: itemForm.availableQty,
      reservedQty: 0,
    });
    setItemModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Fabric & Accessories Inventory"
        subtitle="Transaction-based stock ledger supporting GRN, material issue, returns, transfers, and negative-stock protection."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'inventory-stock.csv',
                  ['Code', 'Type', 'Category', 'Name', 'Color', 'Lot', 'Available', 'Reserved', 'Reorder', 'Unit', 'Unit Price (BDT)'],
                  filteredItems.map((i) => [
                    i.itemCode, i.itemType, i.category, i.name, i.color, i.lotNo || '-',
                    i.availableQty, i.reservedQty, i.reorderLevel, i.unit, i.unitPrice,
                  ])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={secondaryBtnCls} onClick={() => setTxModalOpen(true)}>
              <ArrowRightLeft className="h-3.5 w-3.5" />
              GRN / Issue Stock
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setItemModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Material
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total SKUs" value={filteredItems.length} meta="Fabric & accessories" />
        <KpiCard label="Stock Valuation" value={fmt(totalValuation, 'BDT')} meta="Weighted available stock" tone="positive" />
        <KpiCard label="Low Stock Alerts" value={lowCount} meta="At or below reorder point" tone={lowCount > 0 ? 'danger' : 'positive'} />
        <KpiCard label="Ledger Transactions" value={state.stockTransactions.length} meta="Immutable audit entries" />
      </div>

      {/* Tabs + Type filter */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'items' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Stock Items
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'ledger' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Stock Ledger ({state.stockTransactions.length})
          </button>
        </div>

        {tab === 'items' && (
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            {(['All', 'Fabric', 'Accessories'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  typeFilter === t ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'items' ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Code / Material</th>
                  <th className={tableThCls}>Type / Category</th>
                  <th className={tableThCls}>Lot / Rack</th>
                  <th className={tableThCls}>Available</th>
                  <th className={tableThCls}>Reserved</th>
                  <th className={tableThCls}>Unit Price</th>
                  <th className={tableThCls}>Valuation</th>
                  <th className={tableThCls}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((it) => {
                  const isLow = it.availableQty <= it.reorderLevel;
                  return (
                    <tr key={it.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className={tableTdCls}>
                        <div className="font-semibold text-slate-900 dark:text-white">{it.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{it.itemCode} · {it.color}</div>
                      </td>
                      <td className={tableTdCls}>
                        <div>{it.itemType}</div>
                        <div className="text-[11px] text-slate-500">{it.category}</div>
                      </td>
                      <td className={tableTdCls}>
                        <div className="font-mono text-[11px]">{it.lotNo || '—'}</div>
                        <div className="text-[11px] text-slate-500">{it.warehouseLocation}</div>
                      </td>
                      <td className={`${tableTdCls} font-mono tabular-nums font-semibold ${isLow ? 'text-rose-700 dark:text-rose-400' : ''}`}>
                        {it.availableQty.toLocaleString()} {it.unit}{isLow ? ' (Low)' : ''}
                      </td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{it.reservedQty.toLocaleString()}</td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(it.unitPrice, 'BDT')}</td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(it.availableQty * it.unitPrice, 'BDT')}</td>
                      <td className={tableTdCls}>
                        <button
                          type="button"
                          onClick={() => {
                            setTxForm((p) => ({ ...p, itemId: it.id, txType: 'ISSUE' }));
                            setTxModalOpen(true);
                          }}
                          className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Transact
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Date</th>
                  <th className={tableThCls}>Ref</th>
                  <th className={tableThCls}>Type</th>
                  <th className={tableThCls}>Material</th>
                  <th className={tableThCls}>Qty</th>
                  <th className={tableThCls}>Balance After</th>
                  <th className={tableThCls}>Order / Note</th>
                </tr>
              </thead>
              <tbody>
                {state.stockTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className={`${tableTdCls} font-mono`}>{tx.date}</td>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{tx.reference}</td>
                    <td className={`${tableTdCls} font-semibold ${
                      tx.txType === 'ISSUE' || tx.txType === 'TRANSFER'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}>{tx.txType}</td>
                    <td className={tableTdCls}>{tx.itemName}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{tx.quantity.toLocaleString()}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{tx.balanceAfter.toLocaleString()}</td>
                    <td className={tableTdCls}>{tx.orderCode ? `${tx.orderCode} · ` : ''}{tx.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Transaction Modal */}
      <Modal open={txModalOpen} title="Record Stock Ledger Transaction" onClose={() => setTxModalOpen(false)}>
        <form onSubmit={handleStockTx} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="tx-item">Material Item</label>
            <select id="tx-item" className={inputCls} value={txForm.itemId} onChange={(e) => setTxForm({ ...txForm, itemId: e.target.value })}>
              {state.inventoryItems.map((i) => (
                <option key={i.id} value={i.id}>{i.name} (Avail: {i.availableQty.toLocaleString()} {i.unit})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="tx-type">Transaction Type</label>
            <select id="tx-type" className={inputCls} value={txForm.txType} onChange={(e) => setTxForm({ ...txForm, txType: e.target.value as StockTxType })}>
              <option value="GRN">GRN (Stock In)</option>
              <option value="STOCK_IN">Stock In</option>
              <option value="ISSUE">Material Issue to Production</option>
              <option value="RETURN">Material Return</option>
              <option value="TRANSFER">Stock Transfer Out</option>
              <option value="ADJUSTMENT">Approved Adjustment (+)</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="tx-qty">Quantity</label>
            <input id="tx-qty" type="number" min={0.01} step="0.01" className={inputCls} value={txForm.quantity} onChange={(e) => setTxForm({ ...txForm, quantity: Number(e.target.value) })} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="tx-ref">Reference / GRN No</label>
            <input id="tx-ref" className={inputCls} value={txForm.reference} onChange={(e) => setTxForm({ ...txForm, reference: e.target.value })} placeholder="e.g. GRN-2026-501" />
          </div>
          <div>
            <label className={labelCls} htmlFor="tx-order">Order Allocation</label>
            <select id="tx-order" className={inputCls} value={txForm.orderCode} onChange={(e) => setTxForm({ ...txForm, orderCode: e.target.value })}>
              <option value="">General Store</option>
              {state.orders.map((o) => <option key={o.id} value={o.orderCode}>{o.orderCode}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="tx-note">Audit Note</label>
            <input id="tx-note" className={inputCls} value={txForm.note} onChange={(e) => setTxForm({ ...txForm, note: e.target.value })} placeholder="Purpose or floor department" required />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setTxModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Post Stock Transaction</button>
          </div>
        </form>
      </Modal>

      {/* Register Material Modal */}
      <Modal open={itemModalOpen} title="Register Fabric or Accessory Item" onClose={() => setItemModalOpen(false)}>
        <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls} htmlFor="itm-code">Item Code *</label>
            <input id="itm-code" className={inputCls} value={itemForm.itemCode} onChange={(e) => setItemForm({ ...itemForm, itemCode: e.target.value })} placeholder="e.g. FAB-TWL-240" required />
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-type">Type</label>
            <select id="itm-type" className={inputCls} value={itemForm.itemType} onChange={(e) => setItemForm({ ...itemForm, itemType: e.target.value as 'Fabric' | 'Accessories' })}>
              <option value="Fabric">Fabric</option>
              <option value="Accessories">Accessories</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="itm-name">Material Name *</label>
            <input id="itm-name" className={inputCls} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-cat">Category</label>
            <input id="itm-cat" className={inputCls} value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value as FabricCategory })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-color">Color</label>
            <input id="itm-color" className={inputCls} value={itemForm.color} onChange={(e) => setItemForm({ ...itemForm, color: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-qty">Opening Qty</label>
            <input id="itm-qty" type="number" min={0} className={inputCls} value={itemForm.availableQty} onChange={(e) => setItemForm({ ...itemForm, availableQty: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-unit">Unit</label>
            <select id="itm-unit" className={inputCls} value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}>
              <option value="yds">yds</option>
              <option value="mtr">mtr</option>
              <option value="kg">kg</option>
              <option value="pcs">pcs</option>
              <option value="cones">cones</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-price">Unit Price (BDT)</label>
            <input id="itm-price" type="number" min={0} className={inputCls} value={itemForm.unitPrice} onChange={(e) => setItemForm({ ...itemForm, unitPrice: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="itm-reorder">Reorder Level</label>
            <input id="itm-reorder" type="number" min={0} className={inputCls} value={itemForm.reorderLevel} onChange={(e) => setItemForm({ ...itemForm, reorderLevel: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setItemModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Register Item</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
