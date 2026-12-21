import React, { useMemo, useState } from 'react';
import { Plus, Download, CheckSquare, Square, Eye } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import {
  CurrencyCode,
  Order,
  ORDER_STATUSES,
  OrderStatus,
  PRODUCT_CATEGORIES,
  ProductCategory,
} from '../types/erp';
import {
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  StatusText,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';
import { exportToCSV } from '../utils/erpCalculations';

export function OrdersModule() {
  const {
    state,
    fmt,
    addOrder,
    updateOrderStatus,
    toggleOrderApproval,
    toggleOrderTna,
    globalSearch,
    notify,
  } = useERP();

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);

  const [form, setForm] = useState({
    buyerId: state.buyers[0]?.id || '',
    factoryId: state.factories[0]?.id || 'fac-ashulia-1',
    poNumber: '',
    styleNumber: '',
    category: 'Denim Pants' as ProductCategory,
    description: '',
    quantity: 10000,
    unitPrice: 9.5,
    currency: 'USD' as CurrencyCode,
    orderDate: '2026-12-21',
    shipmentDate: '2027-02-20',
    status: 'Confirmed' as OrderStatus,
    colorName: 'Dark Indigo',
    sizes: '30:32:34',
    ratio: '1:2:2',
    techPackName: '',
  });

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (state.activeFactoryId !== 'all' && o.factoryId !== state.activeFactoryId) return false;
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `${o.orderCode} ${o.buyerName} ${o.poNumber} ${o.styleNumber} ${o.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [globalSearch, state.activeFactoryId, state.orders, statusFilter]);

  const activeOrder: Order | null = useMemo(
    () => state.orders.find((o) => o.id === detailOrderId) || null,
    [detailOrderId, state.orders]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const buyer = state.buyers.find((b) => b.id === form.buyerId);
    if (!buyer || !form.poNumber.trim() || !form.styleNumber.trim() || form.quantity <= 0) {
      notify('Please select a buyer and enter valid PO, Style, and Quantity.', 'error');
      return;
    }

    const sizeList = form.sizes.split(':').map((s) => s.trim()).filter(Boolean);
    const ratioList = form.ratio.split(':').map((r) => Math.max(1, Number(r) || 1));
    const ratioSum = sizeList.reduce((acc, _, i) => acc + (ratioList[i] ?? 1), 0) || 1;
    const matrix = sizeList.map((size, i) => {
      const r = ratioList[i] ?? 1;
      return {
        color: form.colorName || 'Standard',
        size,
        ratio: r,
        qty: Math.round((form.quantity * r) / ratioSum),
      };
    });

    addOrder({
      factoryId: form.factoryId,
      buyerId: buyer.id,
      buyerName: buyer.companyName,
      poNumber: form.poNumber.trim(),
      styleNumber: form.styleNumber.trim(),
      category: form.category,
      description: form.description.trim() || `${form.category} PO ${form.poNumber}`,
      quantity: form.quantity,
      unitPrice: form.unitPrice,
      currency: form.currency,
      orderDate: form.orderDate,
      shipmentDate: form.shipmentDate,
      status: form.status,
      techPackName: form.techPackName || undefined,
      approvals: { sampleApproved: false, fabricApproved: false, accessoriesApproved: false },
      colorSizeMatrix: matrix,
      tnaTasks: [
        { id: `t-${Date.now()}-1`, milestone: 'Sample & Fit Approval', owner: 'Merchandiser', dueDate: form.orderDate, completed: false },
        { id: `t-${Date.now()}-2`, milestone: 'Bulk Fabric & Trim Booking', owner: 'Store Manager', dueDate: form.orderDate, completed: false },
        { id: `t-${Date.now()}-3`, milestone: 'Final AQL Inspection & Ex-Factory', owner: 'Quality Manager', dueDate: form.shipmentDate, completed: false },
      ],
    });
    setModalOpen(false);
    setForm((prev) => ({ ...prev, poNumber: '', styleNumber: '', description: '' }));
  };

  return (
    <div>
      <PageHeader
        title="Orders & Purchase Orders"
        subtitle="End-to-end apparel PO tracking across all 15 lifecycle statuses, color/size ratio matrices, approvals, and TNA calendars."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'orders-register.csv',
                  ['Order ID', 'Buyer', 'PO No', 'Style', 'Category', 'Qty', 'Unit Price', 'Currency', 'Total Value', 'Shipment Date', 'Status'],
                  filtered.map((o) => [
                    o.orderCode,
                    o.buyerName,
                    o.poNumber,
                    o.styleNumber,
                    o.category,
                    o.quantity,
                    o.unitPrice,
                    o.currency,
                    o.totalValue,
                    o.shipmentDate,
                    o.status,
                  ])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Order
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter orders by status"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
        >
          <option value="All">All Statuses ({state.orders.length})</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filtered.length} purchase orders
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching orders"
          description="Create a new buyer purchase order with automatic order ID generation and color/size breakdown."
          actionLabel="Create Order"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Order ID</th>
                  <th className={tableThCls}>Buyer / PO</th>
                  <th className={tableThCls}>Style / Category</th>
                  <th className={tableThCls}>Qty</th>
                  <th className={tableThCls}>Unit / Value</th>
                  <th className={tableThCls}>Shipment</th>
                  <th className={tableThCls}>Approvals</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Detail</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const apprCount = [o.approvals.sampleApproved, o.approvals.fabricApproved, o.approvals.accessoriesApproved].filter(Boolean).length;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className={`${tableTdCls} font-mono font-semibold`}>{o.orderCode}</td>
                      <td className={tableTdCls}>
                        <div className="font-semibold text-slate-900 dark:text-white">{o.buyerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{o.poNumber}</div>
                      </td>
                      <td className={tableTdCls}>
                        <div className="font-medium">{o.styleNumber}</div>
                        <div className="text-[11px] text-slate-500">{o.category}</div>
                      </td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{o.quantity.toLocaleString()}</td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>
                        <div>{fmt(o.totalValue, o.currency)}</div>
                        <div className="text-[11px] text-slate-500">{fmt(o.unitPrice, o.currency, 2)}/pc</div>
                      </td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{o.shipmentDate}</td>
                      <td className={`${tableTdCls} text-xs text-slate-600 dark:text-slate-300 font-mono`}>
                        {apprCount}/3 approved
                      </td>
                      <td className={tableTdCls}>
                        <select
                          aria-label={`Change status for ${o.orderCode}`}
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className={tableTdCls}>
                        <button
                          type="button"
                          onClick={() => setDetailOrderId(o.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Order Modal */}
      <Modal open={modalOpen} title="Create Buyer Purchase Order" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls} htmlFor="ord-buyer">Buyer *</label>
            <select
              id="ord-buyer"
              className={inputCls}
              value={form.buyerId}
              onChange={(e) => setForm({ ...form, buyerId: e.target.value })}
            >
              {state.buyers.map((b) => (
                <option key={b.id} value={b.id}>{b.companyName} ({b.country})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-factory">Factory Unit</label>
            <select
              id="ord-factory"
              className={inputCls}
              value={form.factoryId}
              onChange={(e) => setForm({ ...form, factoryId: e.target.value })}
            >
              {state.factories.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-po">PO Number *</label>
            <input id="ord-po" className={inputCls} value={form.poNumber} onChange={(e) => setForm({ ...form, poNumber: e.target.value })} placeholder="e.g. NDC-PO-9012" required />
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-style">Style Number *</label>
            <input id="ord-style" className={inputCls} value={form.styleNumber} onChange={(e) => setForm({ ...form, styleNumber: e.target.value })} placeholder="e.g. ST-DNM-510" required />
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-cat">Product Category</label>
            <select id="ord-cat" className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}>
              {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-status">Initial Status</label>
            <select id="ord-status" className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as OrderStatus })}>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-qty">Order Quantity (pcs) *</label>
            <input id="ord-qty" type="number" min={1} className={inputCls} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls} htmlFor="ord-price">Unit Price *</label>
              <input id="ord-price" type="number" step="0.01" min={0} className={inputCls} value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} required />
            </div>
            <div>
              <label className={labelCls} htmlFor="ord-cur">Currency</label>
              <select id="ord-cur" className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="BDT">BDT</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-date">Order Date</label>
            <input id="ord-date" type="date" className={inputCls} value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-ship">Shipment Date</label>
            <input id="ord-ship" type="date" className={inputCls} value={form.shipmentDate} onChange={(e) => setForm({ ...form, shipmentDate: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="ord-color">Primary Colorway</label>
            <input id="ord-color" className={inputCls} value={form.colorName} onChange={(e) => setForm({ ...form, colorName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls} htmlFor="ord-sizes">Sizes (colon sep)</label>
              <input id="ord-sizes" className={inputCls} value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} />
            </div>
            <div>
              <label className={labelCls} htmlFor="ord-ratio">Size Ratio</label>
              <input id="ord-ratio" className={inputCls} value={form.ratio} onChange={(e) => setForm({ ...form, ratio: e.target.value })} />
            </div>
          </div>
          <div className="sm:col-span-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300">Calculated Total Order Value</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
              {fmt(form.quantity * form.unitPrice, form.currency)}
            </span>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Create Purchase Order</button>
          </div>
        </form>
      </Modal>

      {/* Complete Order Detail Modal */}
      <Modal
        open={Boolean(activeOrder)}
        title={activeOrder ? `${activeOrder.orderCode} — ${activeOrder.styleNumber}` : ''}
        onClose={() => setDetailOrderId(null)}
        maxWidth="max-w-3xl"
      >
        {activeOrder && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-slate-200 dark:border-slate-800 pb-4">
              <div><span className="text-slate-500">Buyer</span><div className="font-semibold">{activeOrder.buyerName}</div></div>
              <div><span className="text-slate-500">PO Number</span><div className="font-mono font-semibold">{activeOrder.poNumber}</div></div>
              <div><span className="text-slate-500">Order Value</span><div className="font-mono font-semibold">{fmt(activeOrder.totalValue, activeOrder.currency)}</div></div>
              <div><span className="text-slate-500">Status</span><div><StatusText status={activeOrder.status} /></div></div>
            </div>

            {/* Approvals checklist */}
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Merchandising Approvals</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {([
                  ['sampleApproved', 'Sample Approval'],
                  ['fabricApproved', 'Fabric Approval'],
                  ['accessoriesApproved', 'Accessories Approval'],
                ] as const).map(([key, label]) => {
                  const checked = activeOrder.approvals[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleOrderApproval(activeOrder.id, key)}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-left hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color & Size Matrix */}
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Color &amp; Size Ratio Breakdown</h3>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className={tableThCls}>Color</th>
                      <th className={tableThCls}>Size</th>
                      <th className={tableThCls}>Ratio</th>
                      <th className={tableThCls}>Quantity (pcs)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeOrder.colorSizeMatrix.map((row, idx) => (
                      <tr key={idx}>
                        <td className={tableTdCls}>{row.color}</td>
                        <td className={`${tableTdCls} font-mono`}>{row.size}</td>
                        <td className={`${tableTdCls} font-mono`}>{row.ratio}</td>
                        <td className={`${tableTdCls} font-mono tabular-nums`}>{row.qty.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* TNA Calendar */}
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Time &amp; Action (TNA) Calendar</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {activeOrder.tnaTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleOrderTna(activeOrder.id, task.id)}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-left">
                      {task.completed ? (
                        <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                      <span className={task.completed ? 'line-through text-slate-400' : 'font-medium'}>
                        {task.milestone}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono shrink-0">
                      {task.owner} · {task.dueDate}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
