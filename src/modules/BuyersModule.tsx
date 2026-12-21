import React, { useMemo, useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { Buyer, CurrencyCode } from '../types/erp';
import {
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';
import { exportToCSV } from '../utils/erpCalculations';

export function BuyersModule() {
  const { state, fmt, addBuyer, updateBuyer, globalSearch, notify } = useERP();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedBuyer, setSelectedBuyer] = useState<Buyer | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    companyName: '',
    contactPerson: '',
    email: '',
    phone: '',
    country: '',
    paymentTerms: 'LC 60 Days at Sight',
    currency: 'USD' as CurrencyCode,
    outstandingBalance: 0,
    factoryId: state.factories[0]?.id || 'fac-ashulia-1',
  });

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.buyers.filter((b) => {
      if (state.activeFactoryId !== 'all' && b.factoryId !== state.activeFactoryId) return false;
      if (!q) return true;
      return `${b.companyName} ${b.contactPerson} ${b.country} ${b.email}`.toLowerCase().includes(q);
    });
  }, [globalSearch, state.activeFactoryId, state.buyers]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      companyName: '',
      contactPerson: '',
      email: '',
      phone: '',
      country: '',
      paymentTerms: 'LC 60 Days at Sight',
      currency: 'USD',
      outstandingBalance: 0,
      factoryId: state.factories[0]?.id || 'fac-ashulia-1',
    });
    setModalOpen(true);
  };

  const openEdit = (buyer: Buyer) => {
    setEditingId(buyer.id);
    setForm({
      companyName: buyer.companyName,
      contactPerson: buyer.contactPerson,
      email: buyer.email,
      phone: buyer.phone,
      country: buyer.country,
      paymentTerms: buyer.paymentTerms,
      currency: buyer.currency,
      outstandingBalance: buyer.outstandingBalance,
      factoryId: buyer.factoryId,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.contactPerson.trim() || !form.country.trim()) {
      notify('Company name, contact person, and country are required.', 'error');
      return;
    }
    if (editingId) {
      updateBuyer(editingId, form);
    } else {
      addBuyer(form);
    }
    setModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Buyer Management"
        subtitle="International and local buyer directory, payment terms, order history, and outstanding receivables."
        actions={
          <>
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={() =>
                exportToCSV(
                  'buyers-directory.csv',
                  ['Company', 'Contact', 'Email', 'Phone', 'Country', 'Payment Terms', 'Currency', 'Outstanding'],
                  filtered.map((b) => [b.companyName, b.contactPerson, b.email, b.phone, b.country, b.paymentTerms, b.currency, b.outstandingBalance])
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button type="button" className={primaryBtnCls} onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add Buyer
            </button>
          </>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No buyers found"
          description="Register your first international or domestic buyer to start tracking purchase orders and LC receivables."
          actionLabel="Add Buyer"
          onAction={openCreate}
        />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Company Name</th>
                  <th className={tableThCls}>Contact Person</th>
                  <th className={tableThCls}>Country</th>
                  <th className={tableThCls}>Payment Terms</th>
                  <th className={tableThCls}>Orders</th>
                  <th className={tableThCls}>Outstanding</th>
                  <th className={tableThCls}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((buyer) => {
                  const buyerOrders = state.orders.filter((o) => o.buyerId === buyer.id);
                  return (
                    <tr key={buyer.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className={tableTdCls}>
                        <div className="font-semibold text-slate-900 dark:text-white">{buyer.companyName}</div>
                        <div className="text-[11px] text-slate-500">{buyer.email}</div>
                      </td>
                      <td className={tableTdCls}>
                        <div>{buyer.contactPerson}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{buyer.phone}</div>
                      </td>
                      <td className={tableTdCls}>{buyer.country}</td>
                      <td className={tableTdCls}>{buyer.paymentTerms}</td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{buyerOrders.length}</td>
                      <td className={`${tableTdCls} font-mono tabular-nums font-semibold`}>
                        {fmt(buyer.outstandingBalance, buyer.currency)}
                      </td>
                      <td className={tableTdCls}>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBuyer(buyer)}
                            className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            History
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(buyer)}
                            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Buyer Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? 'Edit Buyer' : 'Register New Buyer'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="buyer-company">Company Name *</label>
            <input
              id="buyer-company"
              className={inputCls}
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              placeholder="e.g. Nordic Denim Co."
              required
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-contact">Contact Person *</label>
            <input
              id="buyer-contact"
              className={inputCls}
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-country">Country *</label>
            <input
              id="buyer-country"
              className={inputCls}
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              placeholder="e.g. Germany"
              required
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-email">Email</label>
            <input
              id="buyer-email"
              type="email"
              className={inputCls}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-phone">Phone</label>
            <input
              id="buyer-phone"
              className={inputCls}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-terms">Payment Terms</label>
            <input
              id="buyer-terms"
              className={inputCls}
              value={form.paymentTerms}
              onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-currency">Currency</label>
            <select
              id="buyer-currency"
              className={inputCls}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="BDT">BDT (৳)</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-balance">Opening Outstanding</label>
            <input
              id="buyer-balance"
              type="number"
              min={0}
              className={inputCls}
              value={form.outstandingBalance}
              onChange={(e) => setForm({ ...form, outstandingBalance: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="buyer-factory">Assigned Factory Unit</label>
            <select
              id="buyer-factory"
              className={inputCls}
              value={form.factoryId}
              onChange={(e) => setForm({ ...form, factoryId: e.target.value })}
            >
              {state.factories.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnCls}>
              {editingId ? 'Save Changes' : 'Save Buyer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Buyer Order History Modal */}
      <Modal
        open={Boolean(selectedBuyer)}
        title={selectedBuyer ? `${selectedBuyer.companyName} — Order History` : ''}
        onClose={() => setSelectedBuyer(null)}
        maxWidth="max-w-3xl"
      >
        {selectedBuyer && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-slate-200 dark:border-slate-800 pb-3">
              <div><span className="text-slate-500">Contact:</span><div className="font-semibold">{selectedBuyer.contactPerson}</div></div>
              <div><span className="text-slate-500">Country:</span><div className="font-semibold">{selectedBuyer.country}</div></div>
              <div><span className="text-slate-500">Terms:</span><div className="font-semibold">{selectedBuyer.paymentTerms}</div></div>
              <div><span className="text-slate-500">Receivable:</span><div className="font-semibold font-mono">{fmt(selectedBuyer.outstandingBalance, selectedBuyer.currency)}</div></div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className={tableThCls}>Order ID</th>
                    <th className={tableThCls}>PO / Style</th>
                    <th className={tableThCls}>Qty</th>
                    <th className={tableThCls}>Value</th>
                    <th className={tableThCls}>Shipment</th>
                    <th className={tableThCls}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {state.orders
                    .filter((o) => o.buyerId === selectedBuyer.id)
                    .map((o) => (
                      <tr key={o.id}>
                        <td className={`${tableTdCls} font-mono font-semibold`}>{o.orderCode}</td>
                        <td className={tableTdCls}>{o.poNumber} · {o.styleNumber}</td>
                        <td className={`${tableTdCls} font-mono tabular-nums`}>{o.quantity.toLocaleString()}</td>
                        <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(o.totalValue, o.currency)}</td>
                        <td className={`${tableTdCls} font-mono`}>{o.shipmentDate}</td>
                        <td className={tableTdCls}>{o.status}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
