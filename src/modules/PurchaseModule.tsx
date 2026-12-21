import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { PurchaseOrder } from '../types/erp';
import {
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';

export function PurchaseModule() {
  const { state, fmt, addPurchaseOrder, updatePurchaseOrderStatus, addSupplier, notify } = useERP();
  const [tab, setTab] = useState<'pos' | 'suppliers'>('pos');
  const [poModal, setPoModal] = useState(false);
  const [supModal, setSupModal] = useState(false);

  const [poForm, setPoForm] = useState({
    supplierId: state.suppliers[0]?.id || '',
    itemSummary: '',
    orderCode: state.orders[0]?.orderCode || '',
    quantity: 1000,
    unit: 'yds',
    unitPrice: 280,
    expectedDate: '2027-01-05',
    quotationNote: '',
  });

  const [supForm, setSupForm] = useState({
    name: '',
    category: 'Denim Fabric',
    contactPerson: '',
    email: '',
    phone: '',
    country: 'Bangladesh',
    paymentTerms: 'LC 60 Days',
  });

  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    const sup = state.suppliers.find((s) => s.id === poForm.supplierId);
    if (!sup || !poForm.itemSummary.trim()) {
      notify('Supplier and item description are required.', 'error');
      return;
    }
    addPurchaseOrder({
      factoryId: sup.factoryId,
      supplierId: sup.id,
      supplierName: sup.name,
      itemSummary: poForm.itemSummary,
      orderCode: poForm.orderCode,
      quantity: poForm.quantity,
      unit: poForm.unit,
      unitPrice: poForm.unitPrice,
      totalAmount: poForm.quantity * poForm.unitPrice,
      currency: 'BDT',
      requisitionNo: `PR-2026-${150 + state.purchaseOrders.length}`,
      expectedDate: poForm.expectedDate,
      status: 'Requisition',
      quotationNote: poForm.quotationNote,
    });
    setPoModal(false);
    setPoForm((p) => ({ ...p, itemSummary: '', quotationNote: '' }));
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supForm.name.trim()) return;
    addSupplier({
      ...supForm,
      factoryId: state.factories[0]?.id || 'fac-ashulia-1',
      outstandingBalance: 0,
      rating: 4.5,
      onTimeDeliveryPercent: 95,
    });
    setSupModal(false);
    setSupForm((p) => ({ ...p, name: '', contactPerson: '', email: '', phone: '' }));
  };

  return (
    <div>
      <PageHeader
        title="Purchase & Supplier Management"
        subtitle="Supplier registration, purchase requisitions, quotation comparisons, PO approvals, and outstanding payable balances."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => setSupModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Supplier
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setPoModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Purchase Order
            </button>
          </>
        }
      />

      <div className="mb-4 flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        <button type="button" onClick={() => setTab('pos')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'pos' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Purchase Orders ({state.purchaseOrders.length})
        </button>
        <button type="button" onClick={() => setTab('suppliers')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'suppliers' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Suppliers ({state.suppliers.length})
        </button>
      </div>

      {tab === 'pos' ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>PO / Req No</th>
                  <th className={tableThCls}>Supplier</th>
                  <th className={tableThCls}>Item Summary</th>
                  <th className={tableThCls}>Qty / Rate</th>
                  <th className={tableThCls}>Total</th>
                  <th className={tableThCls}>Expected</th>
                  <th className={tableThCls}>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.purchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td className={tableTdCls}>
                      <div className="font-mono font-semibold">{po.poNo}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{po.requisitionNo}</div>
                    </td>
                    <td className={tableTdCls}>{po.supplierName}</td>
                    <td className={tableTdCls}>
                      <div>{po.itemSummary}</div>
                      {po.quotationNote && <div className="text-[11px] text-slate-500">{po.quotationNote}</div>}
                    </td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{po.quantity.toLocaleString()} {po.unit} @ {fmt(po.unitPrice, po.currency)}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{fmt(po.totalAmount, po.currency)}</td>
                    <td className={`${tableTdCls} font-mono`}>{po.expectedDate}</td>
                    <td className={tableTdCls}>
                      <select
                        aria-label={`Status for ${po.poNo}`}
                        value={po.status}
                        onChange={(e) => updatePurchaseOrderStatus(po.id, e.target.value as PurchaseOrder['status'])}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                      >
                        {['Requisition', 'Approved', 'Ordered', 'Partially Received', 'Received', 'Returned'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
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
                  <th className={tableThCls}>Supplier</th>
                  <th className={tableThCls}>Category</th>
                  <th className={tableThCls}>Contact</th>
                  <th className={tableThCls}>Terms</th>
                  <th className={tableThCls}>OTD % / Rating</th>
                  <th className={tableThCls}>Payable Balance</th>
                </tr>
              </thead>
              <tbody>
                {state.suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className={tableTdCls}><div className="font-semibold">{s.name}</div><div className="text-[11px] text-slate-500">{s.country}</div></td>
                    <td className={tableTdCls}>{s.category}</td>
                    <td className={tableTdCls}><div>{s.contactPerson}</div><div className="text-[11px] text-slate-500 font-mono">{s.phone}</div></td>
                    <td className={tableTdCls}>{s.paymentTerms}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{s.onTimeDeliveryPercent}% · {s.rating}/5</td>
                    <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>{fmt(s.outstandingBalance, 'BDT')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={poModal} title="Create Supplier Purchase Order" onClose={() => setPoModal(false)}>
        <form onSubmit={handleCreatePO} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="po-sup">Supplier</label>
            <select id="po-sup" className={inputCls} value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
              {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="po-item">Item Summary *</label>
            <input id="po-item" className={inputCls} value={poForm.itemSummary} onChange={(e) => setPoForm({ ...poForm, itemSummary: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="po-qty">Quantity</label>
            <input id="po-qty" type="number" min={1} className={inputCls} value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="po-price">Unit Price (BDT)</label>
            <input id="po-price" type="number" min={0} className={inputCls} value={poForm.unitPrice} onChange={(e) => setPoForm({ ...poForm, unitPrice: Number(e.target.value) })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="po-date">Expected Date</label>
            <input id="po-date" type="date" className={inputCls} value={poForm.expectedDate} onChange={(e) => setPoForm({ ...poForm, expectedDate: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="po-ord">Linked Order</label>
            <select id="po-ord" className={inputCls} value={poForm.orderCode} onChange={(e) => setPoForm({ ...poForm, orderCode: e.target.value })}>
              {state.orders.map((o) => <option key={o.id} value={o.orderCode}>{o.orderCode}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="po-note">Quotation Comparison Note</label>
            <input id="po-note" className={inputCls} value={poForm.quotationNote} onChange={(e) => setPoForm({ ...poForm, quotationNote: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setPoModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Submit PO</button>
          </div>
        </form>
      </Modal>

      <Modal open={supModal} title="Register New Supplier" onClose={() => setSupModal(false)}>
        <form onSubmit={handleAddSupplier} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="sup-name">Supplier Name *</label>
            <input id="sup-name" className={inputCls} value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="sup-cat">Category</label>
            <input id="sup-cat" className={inputCls} value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="sup-cp">Contact Person</label>
            <input id="sup-cp" className={inputCls} value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="sup-phone">Phone</label>
            <input id="sup-phone" className={inputCls} value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="sup-terms">Payment Terms</label>
            <input id="sup-terms" className={inputCls} value={supForm.paymentTerms} onChange={(e) => setSupForm({ ...supForm, paymentTerms: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setSupModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
