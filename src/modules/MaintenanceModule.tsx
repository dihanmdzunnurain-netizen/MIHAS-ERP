import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { ComplianceDocument, MachineAsset } from '../types/erp';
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

export function MaintenanceModule() {
  const { state, fmt, addMachine, updateMachineStatus, addComplianceDoc, updateComplianceDoc } = useERP();
  const [tab, setTab] = useState<'machines' | 'compliance'>('machines');
  const [mchModal, setMchModal] = useState(false);
  const [docModal, setDocModal] = useState(false);
  const [editingCapaId, setEditingCapaId] = useState<string | null>(null);
  const [capaDraft, setCapaDraft] = useState('');

  const [mchForm, setMchForm] = useState({
    machineCode: '',
    type: 'Single Needle Lockstitch',
    brand: 'Juki DDL-8700',
    lineName: 'Line 05',
    purchaseDate: '2025-01-10',
    nextMaintenanceDate: '2027-01-20',
  });

  const [docForm, setDocForm] = useState({
    title: '',
    category: 'License' as ComplianceDocument['category'],
    authority: 'BGMEA / DIFE',
    referenceNo: '',
    issueDate: '2026-01-01',
    expiryDate: '2027-01-01',
    capaNote: '',
  });

  const handleAddMachine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mchForm.machineCode.trim()) return;
    addMachine({
      ...mchForm,
      factoryId: state.factories[0]?.id || 'fac-ashulia-1',
      lastMaintenanceDate: '2026-12-01',
      downtimeHours: 0,
      maintenanceCost: 0,
      status: 'Operational',
    });
    setMchModal(false);
    setMchForm((p) => ({ ...p, machineCode: '' }));
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm.title.trim()) return;
    addComplianceDoc({
      ...docForm,
      factoryId: state.factories[0]?.id || 'fac-ashulia-1',
      status: 'Valid',
    });
    setDocModal(false);
    setDocForm((p) => ({ ...p, title: '', referenceNo: '', capaNote: '' }));
  };

  return (
    <div>
      <PageHeader
        title="Maintenance & Compliance"
        subtitle="Machine asset registry, preventive maintenance schedules, downtime tracking, and factory licenses / audit expiry reminders."
        actions={
          <>
            <button type="button" className={secondaryBtnCls} onClick={() => setDocModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Certificate
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setMchModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              Register Machine
            </button>
          </>
        }
      />

      <div className="mb-4 flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        <button type="button" onClick={() => setTab('machines')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'machines' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Machines &amp; Maintenance ({state.machines.length})
        </button>
        <button type="button" onClick={() => setTab('compliance')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'compliance' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Compliance &amp; Licenses ({state.complianceDocs.length})
        </button>
      </div>

      {tab === 'machines' ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Machine ID</th>
                  <th className={tableThCls}>Type / Brand</th>
                  <th className={tableThCls}>Line</th>
                  <th className={tableThCls}>Next Service</th>
                  <th className={tableThCls}>Downtime</th>
                  <th className={tableThCls}>Cost</th>
                  <th className={tableThCls}>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.machines.map((m) => (
                  <tr key={m.id}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{m.machineCode}</td>
                    <td className={tableTdCls}><div>{m.type}</div><div className="text-[11px] text-slate-500">{m.brand}</div></td>
                    <td className={tableTdCls}>{m.lineName}</td>
                    <td className={`${tableTdCls} font-mono`}>{m.nextMaintenanceDate}</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{m.downtimeHours}h</td>
                    <td className={`${tableTdCls} font-mono tabular-nums`}>{fmt(m.maintenanceCost, 'BDT')}</td>
                    <td className={tableTdCls}>
                      <select
                        aria-label={`Status for ${m.machineCode}`}
                        value={m.status}
                        onChange={(e) => updateMachineStatus(m.id, e.target.value as MachineAsset['status'])}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                      >
                        <option value="Operational">Operational</option>
                        <option value="Under Maintenance">Under Maintenance</option>
                        <option value="Breakdown">Breakdown</option>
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
                  <th className={tableThCls}>Document / License</th>
                  <th className={tableThCls}>Category / Authority</th>
                  <th className={tableThCls}>Ref No</th>
                  <th className={tableThCls}>Expiry</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>CAPA Note</th>
                </tr>
              </thead>
              <tbody>
                {state.complianceDocs.map((d) => {
                  const daysLeft = Math.ceil((new Date(d.expiryDate).getTime() - Date.now()) / 86400000);
                  const alertLabel =
                    Number.isNaN(daysLeft)
                      ? ''
                      : daysLeft < 0
                      ? `${Math.abs(daysLeft)}d overdue`
                      : daysLeft <= 45
                      ? `${daysLeft}d left (Renew Soon)`
                      : `${daysLeft}d left`;
                  return (
                    <tr key={d.id}>
                      <td className={`${tableTdCls} font-semibold`}>{d.title}</td>
                      <td className={tableTdCls}><div>{d.category}</div><div className="text-[11px] text-slate-500">{d.authority}</div></td>
                      <td className={`${tableTdCls} font-mono`}>{d.referenceNo}</td>
                      <td className={`${tableTdCls} font-mono`}>
                        <div>{d.expiryDate}</div>
                        <div className={`text-[10px] font-sans font-semibold ${daysLeft < 0 ? 'text-rose-600' : daysLeft <= 45 ? 'text-amber-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                          {alertLabel}
                        </div>
                      </td>
                      <td className={tableTdCls}>
                        <select
                          aria-label={`Compliance status for ${d.title}`}
                          value={d.status}
                          onChange={(e) => updateComplianceDoc(d.id, { status: e.target.value as ComplianceDocument['status'] })}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                        >
                          <option value="Valid">Valid</option>
                          <option value="Expiring Soon">Expiring Soon</option>
                          <option value="Expired">Expired</option>
                        </select>
                      </td>
                      <td className={`${tableTdCls} max-w-xs`}>
                        {editingCapaId === d.id ? (
                          <div className="flex gap-1.5">
                            <input
                              className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs w-44"
                              value={capaDraft}
                              onChange={(e) => setCapaDraft(e.target.value)}
                              placeholder="Enter CAPA action"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updateComplianceDoc(d.id, { capaNote: capaDraft.trim() });
                                setEditingCapaId(null);
                              }}
                              className="rounded bg-navy-800 dark:bg-sky-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">{d.capaNote || '—'}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCapaId(d.id);
                                setCapaDraft(d.capaNote || '');
                              }}
                              className="text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline shrink-0 cursor-pointer"
                            >
                              Edit CAPA
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={mchModal} title="Register Machine Asset" onClose={() => setMchModal(false)}>
        <form onSubmit={handleAddMachine} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={labelCls} htmlFor="mc-code">Machine Code *</label><input id="mc-code" className={inputCls} value={mchForm.machineCode} onChange={(e) => setMchForm({ ...mchForm, machineCode: e.target.value })} placeholder="SN-JUKI-088" required /></div>
          <div><label className={labelCls} htmlFor="mc-line">Line</label><input id="mc-line" className={inputCls} value={mchForm.lineName} onChange={(e) => setMchForm({ ...mchForm, lineName: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="mc-type">Type</label><input id="mc-type" className={inputCls} value={mchForm.type} onChange={(e) => setMchForm({ ...mchForm, type: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="mc-brand">Brand / Model</label><input id="mc-brand" className={inputCls} value={mchForm.brand} onChange={(e) => setMchForm({ ...mchForm, brand: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="mc-next">Next Maintenance</label><input id="mc-next" type="date" className={inputCls} value={mchForm.nextMaintenanceDate} onChange={(e) => setMchForm({ ...mchForm, nextMaintenanceDate: e.target.value })} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setMchModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Register</button>
          </div>
        </form>
      </Modal>

      <Modal open={docModal} title="Add Compliance Document" onClose={() => setDocModal(false)}>
        <form onSubmit={handleAddDoc} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className={labelCls} htmlFor="dc-title">Document Title *</label><input id="dc-title" className={inputCls} value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} required /></div>
          <div><label className={labelCls} htmlFor="dc-cat">Category</label><select id="dc-cat" className={inputCls} value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value as ComplianceDocument['category'] })}>{['License', 'Audit', 'Certificate', 'Fire Safety', 'Environmental'].map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <div><label className={labelCls} htmlFor="dc-ref">Ref No</label><input id="dc-ref" className={inputCls} value={docForm.referenceNo} onChange={(e) => setDocForm({ ...docForm, referenceNo: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="dc-exp">Expiry Date</label><input id="dc-exp" type="date" className={inputCls} value={docForm.expiryDate} onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })} /></div>
          <div><label className={labelCls} htmlFor="dc-capa">CAPA Note</label><input id="dc-capa" className={inputCls} value={docForm.capaNote} onChange={(e) => setDocForm({ ...docForm, capaNote: e.target.value })} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setDocModal(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Document</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
