import React, { useMemo, useState } from 'react';
import { FileText, Plus } from 'lucide-react';
import { useERP } from '../context/ERPContext';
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
import { CurrencyCode, FactoryDocument, LCRecord } from '../types/erp';

export function CommercialLCModule() {
  const { state, fmt, addLCRecord, updateLCStatus, addFactoryDocument } = useERP();
  const [tab, setTab] = useState<'lc' | 'documents'>('lc');

  const [lcOpen, setLcOpen] = useState(false);
  const [lcNumber, setLcNumber] = useState('');
  const [lcType, setLcType] = useState<'Export LC' | 'Back-to-Back LC'>('Export LC');
  const [bankName, setBankName] = useState('HSBC Bangladesh');
  const [partyName, setPartyName] = useState('');
  const [orderCode, setOrderCode] = useState(state.orders[0]?.orderCode || '');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [amount, setAmount] = useState('45000');
  const [marginPercent, setMarginPercent] = useState('5');
  const [expiryDate, setExpiryDate] = useState('2027-03-30');
  const [shipmentDeadline, setShipmentDeadline] = useState('2027-03-10');

  const [docOpen, setDocOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<FactoryDocument['category']>('LC Document');
  const [docFile, setDocFile] = useState('');
  const [docRef, setDocRef] = useState('');
  const [docAccess, setDocAccess] = useState<FactoryDocument['accessLevel']>('Managers');

  const scopedLcs = useMemo(
    () => state.lcRecords.filter((l) => state.activeFactoryId === 'all' || l.factoryId === state.activeFactoryId),
    [state.activeFactoryId, state.lcRecords]
  );

  const exportLcTotal = scopedLcs
    .filter((l) => l.lcType === 'Export LC')
    .reduce((s, l) => s + l.amount * (state.company.exchangeRates[l.currency] || 1), 0);
  const b2bLcTotal = scopedLcs
    .filter((l) => l.lcType === 'Back-to-Back LC')
    .reduce((s, l) => s + l.amount * (state.company.exchangeRates[l.currency] || 1), 0);

  const handleSaveLC = (e: React.FormEvent) => {
    e.preventDefault();
    addLCRecord({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      lcNumber: lcNumber.trim(),
      lcType,
      bankName: bankName.trim(),
      partyName: partyName.trim(),
      orderCode,
      currency,
      amount: Math.max(0, Number(amount) || 0),
      marginPercent: Math.max(0, Number(marginPercent) || 0),
      issueDate: new Date().toISOString().slice(0, 10),
      expiryDate,
      shipmentDeadline,
      status: 'Opened',
    });
    setLcOpen(false);
    setLcNumber('');
    setPartyName('');
  };

  const handleSaveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    addFactoryDocument({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      title: docTitle.trim(),
      category: docCategory,
      linkedRef: docRef.trim() || undefined,
      fileName: docFile.trim() || 'document.pdf',
      uploadedBy: state.currentRole,
      accessLevel: docAccess,
    });
    setDocOpen(false);
    setDocTitle('');
    setDocFile('');
    setDocRef('');
  };

  return (
    <div>
      <PageHeader
        title="Commercial Banking, LC & Document Vault"
        subtitle="Manage Export LCs, Back-to-Back LCs, shipment expiry deadlines, and role-controlled factory documents."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => setDocOpen(true)}>
              <FileText className="h-4 w-4" />
              Archive Document
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setLcOpen(true)}>
              <Plus className="h-4 w-4" />
              New LC Record
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Export LC Value" value={fmt(exportLcTotal)} meta={`${scopedLcs.filter((l) => l.lcType === 'Export LC').length} master LCs`} tone="positive" />
        <KpiCard label="Back-to-Back LC Value" value={fmt(b2bLcTotal)} meta={`${scopedLcs.filter((l) => l.lcType === 'Back-to-Back LC').length} supplier LCs`} tone="warning" />
        <KpiCard label="Net LC Margin Headroom" value={fmt(Math.max(0, exportLcTotal - b2bLcTotal))} meta="Export minus B2B" />
        <KpiCard label="Vault Documents" value={state.factoryDocuments.length} meta="Access controlled" />
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800 mb-5">
        <button
          type="button"
          onClick={() => setTab('lc')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
            tab === 'lc'
              ? 'border-navy-800 text-navy-900 dark:border-sky-400 dark:text-sky-300'
              : 'border-transparent text-slate-500'
          }`}
        >
          Export &amp; Back-to-Back LC ({scopedLcs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('documents')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
            tab === 'documents'
              ? 'border-navy-800 text-navy-900 dark:border-sky-400 dark:text-sky-300'
              : 'border-transparent text-slate-500'
          }`}
        >
          Document Management Vault ({state.factoryDocuments.length})
        </button>
      </div>

      {tab === 'lc' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>LC Number</th>
                <th className={tableThCls}>Type</th>
                <th className={tableThCls}>Bank / Party</th>
                <th className={tableThCls}>Order</th>
                <th className={tableThCls}>Amount</th>
                <th className={tableThCls}>Ship / Expiry</th>
                <th className={tableThCls}>Status</th>
              </tr>
            </thead>
            <tbody>
              {scopedLcs.map((lc) => (
                <tr key={lc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className={`${tableTdCls} font-mono font-semibold`}>{lc.lcNumber}</td>
                  <td className={tableTdCls}>{lc.lcType}</td>
                  <td className={tableTdCls}>
                    <div className="font-medium">{lc.bankName}</div>
                    <div className="text-[11px] text-slate-500">{lc.partyName}</div>
                  </td>
                  <td className={`${tableTdCls} font-mono`}>{lc.orderCode}</td>
                  <td className={`${tableTdCls} font-mono font-semibold`}>
                    {lc.currency} {lc.amount.toLocaleString()}
                    <div className="text-[11px] text-slate-500 font-normal">{fmt(lc.amount, lc.currency)} · {lc.marginPercent}% margin</div>
                  </td>
                  <td className={`${tableTdCls} font-mono`}>
                    <div>Ship: {lc.shipmentDeadline}</div>
                    <div className="text-[11px] text-slate-500">Exp: {lc.expiryDate}</div>
                  </td>
                  <td className={tableTdCls}>
                    <select
                      aria-label={`Status for ${lc.lcNumber}`}
                      value={lc.status}
                      onChange={(e) => updateLCStatus(lc.id, e.target.value as LCRecord['status'])}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                    >
                      {['Draft', 'Opened', 'Amended', 'Shipped', 'Realized', 'Expired'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'documents' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>Doc No</th>
                <th className={tableThCls}>Title / File</th>
                <th className={tableThCls}>Category</th>
                <th className={tableThCls}>Linked Ref</th>
                <th className={tableThCls}>Access Level</th>
                <th className={tableThCls}>Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {state.factoryDocuments.map((d) => (
                <tr key={d.id}>
                  <td className={`${tableTdCls} font-mono font-semibold`}>{d.docNo}</td>
                  <td className={tableTdCls}>
                    <div className="font-medium">{d.title}</div>
                    <div className="font-mono text-[11px] text-slate-500">{d.fileName}</div>
                  </td>
                  <td className={tableTdCls}>{d.category}</td>
                  <td className={`${tableTdCls} font-mono`}>{d.linkedRef || '—'}</td>
                  <td className={tableTdCls}><StatusText status={d.accessLevel} tone={d.accessLevel === 'Owner Only' ? 'danger' : d.accessLevel === 'HR & Finance' ? 'warning' : 'info'} /></td>
                  <td className={`${tableTdCls} font-mono text-[11px]`}>{d.uploadedAt} · {d.uploadedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={lcOpen} title="Add Export / Back-to-Back LC" onClose={() => setLcOpen(false)}>
        <form onSubmit={handleSaveLC} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="lc-no">LC Number *</label>
            <input id="lc-no" className={inputCls} value={lcNumber} onChange={(e) => setLcNumber(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-type">LC Type</label>
            <select id="lc-type" className={inputCls} value={lcType} onChange={(e) => setLcType(e.target.value as typeof lcType)}>
              <option value="Export LC">Export LC</option>
              <option value="Back-to-Back LC">Back-to-Back LC</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-bank">Bank Name *</label>
            <input id="lc-bank" className={inputCls} value={bankName} onChange={(e) => setBankName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-party">Buyer / Supplier Party *</label>
            <input id="lc-party" className={inputCls} value={partyName} onChange={(e) => setPartyName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-order">Linked Order</label>
            <select id="lc-order" className={inputCls} value={orderCode} onChange={(e) => setOrderCode(e.target.value)}>
              {state.orders.map((o) => <option key={o.id} value={o.orderCode}>{o.orderCode} ({o.styleNumber})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls} htmlFor="lc-cur">Currency</label>
              <select id="lc-cur" className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                {(['USD', 'EUR', 'GBP', 'BDT'] as CurrencyCode[]).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="lc-amt">Amount *</label>
              <input id="lc-amt" type="number" step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-ship">Shipment Deadline</label>
            <input id="lc-ship" type="date" className={inputCls} value={shipmentDeadline} onChange={(e) => setShipmentDeadline(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-exp">LC Expiry Date</label>
            <input id="lc-exp" type="date" className={inputCls} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="lc-margin">Margin %</label>
            <input id="lc-margin" type="number" step="0.1" className={inputCls} value={marginPercent} onChange={(e) => setMarginPercent(e.target.value)} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setLcOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save LC Record</button>
          </div>
        </form>
      </Modal>

      <Modal open={docOpen} title="Archive Document in Vault" onClose={() => setDocOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSaveDoc} className="space-y-3">
          <div>
            <label className={labelCls} htmlFor="doc-title">Document Title *</label>
            <input id="doc-title" className={inputCls} value={docTitle} onChange={(e) => setDocTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="doc-cat">Category</label>
              <select id="doc-cat" className={inputCls} value={docCategory} onChange={(e) => setDocCategory(e.target.value as FactoryDocument['category'])}>
                {['Tech Pack', 'LC Document', 'Payroll Batch', 'Compliance', 'Invoice', 'Contract', 'SOP'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="doc-acc">Access Level</label>
              <select id="doc-acc" className={inputCls} value={docAccess} onChange={(e) => setDocAccess(e.target.value as FactoryDocument['accessLevel'])}>
                {['All Staff', 'Managers', 'HR & Finance', 'Owner Only'].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="doc-file">File Name *</label>
              <input id="doc-file" className={inputCls} placeholder="hsbc-lc-2026.pdf" value={docFile} onChange={(e) => setDocFile(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls} htmlFor="doc-ref">Linked Ref</label>
              <input id="doc-ref" className={inputCls} placeholder="ORD-2026-101" value={docRef} onChange={(e) => setDocRef(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setDocOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Archive Document</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
