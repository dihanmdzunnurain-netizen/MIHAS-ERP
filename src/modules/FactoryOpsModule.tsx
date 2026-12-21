import React, { useMemo, useState } from 'react';
import { Check, Plus, ShieldCheck, Truck, X } from 'lucide-react';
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
import { MfaChallengeModal } from '../components/ui/MfaChallengeModal';
import { calculateAssetDepreciation } from '../utils/erpCalculations';
import { FactoryAsset, GateVehicleLog, InternalApprovalRequest, SubcontractWorkOrder } from '../types/erp';

export function FactoryOpsModule() {
  const {
    state,
    fmt,
    notify,
    addSubcontractFactory,
    addSubcontractWorkOrder,
    recordSubcontractReturn,
    addGateVehicle,
    markGateVehicleExit,
    addSparePart,
    adjustSparePartQty,
    addFactoryAsset,
    decideApprovalRequest,
  } = useERP();

  const [tab, setTab] = useState<'subcontract' | 'gate' | 'spares' | 'assets' | 'approvals'>('subcontract');
  const [mfaReq, setMfaReq] = useState<InternalApprovalRequest | null>(null);

  // Subcontract modals
  const [subFacOpen, setSubFacOpen] = useState(false);
  const [sfName, setSfName] = useState('');
  const [sfLocation, setSfLocation] = useState('Gazipur');
  const [sfSpecialty, setSfSpecialty] = useState('Washing & Dyeing');
  const [sfContact, setSfContact] = useState('');
  const [sfPhone, setSfPhone] = useState('');

  const [woOpen, setWoOpen] = useState(false);
  const [woFacId, setWoFacId] = useState(state.subcontractFactories[0]?.id || '');
  const [woOrderCode, setWoOrderCode] = useState(state.orders[0]?.orderCode || '');
  const [woProcess, setWoProcess] = useState<SubcontractWorkOrder['process']>('Washing');
  const [woQty, setWoQty] = useState('1200');
  const [woRate, setWoRate] = useState('45');
  const [woMaterial, setWoMaterial] = useState('Cut denim panels + wash chemical');

  // Gate vehicle modal
  const [gateOpen, setGateOpen] = useState(false);
  const [vehNo, setVehNo] = useState('');
  const [vehType, setVehType] = useState<GateVehicleLog['vehicleType']>('Covered Van');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [purpose, setPurpose] = useState<GateVehicleLog['purpose']>('Material Delivery');
  const [vehRef, setVehRef] = useState('');

  // Spare part modal
  const [spOpen, setSpOpen] = useState(false);
  const [spCode, setSpCode] = useState('');
  const [spName, setSpName] = useState('');
  const [spMachine, setSpMachine] = useState('Juki DDL-8700');
  const [spQty, setSpQty] = useState('15');
  const [spReorder, setSpReorder] = useState('5');
  const [spPrice, setSpPrice] = useState('450');

  // Asset modal
  const [astOpen, setAstOpen] = useState(false);
  const [astCode, setAstCode] = useState('');
  const [astName, setAstName] = useState('');
  const [astCat, setAstCat] = useState<FactoryAsset['category']>('Machinery');
  const [astCost, setAstCost] = useState('850000');
  const [astSalvage, setAstSalvage] = useState('85000');
  const [astLife, setAstLife] = useState('8');
  const [astMethod, setAstMethod] = useState<FactoryAsset['depreciationMethod']>('Straight-Line');

  const pendingApprovals = state.approvalRequests.filter((r) => r.status === 'Pending');
  const vehiclesInside = state.gateVehicles.filter((v) => v.status === 'Inside').length;
  const lowSpares = state.spareParts.filter((s) => s.availableQty <= s.reorderLevel).length;

  const totalBookValue = useMemo(() => {
    const nowYear = new Date().getFullYear();
    return state.factoryAssets.reduce((sum, a) => {
      const pYear = Number(a.purchaseDate.slice(0, 4)) || nowYear;
      const elapsed = Math.max(0, nowYear - pYear);
      const dep = calculateAssetDepreciation({
        purchaseCostBdt: a.purchaseCostBdt,
        salvageValueBdt: a.salvageValueBdt,
        usefulLifeYears: a.usefulLifeYears,
        method: a.depreciationMethod,
        elapsedYears: elapsed,
      });
      return sum + dep.bookValue;
    }, 0);
  }, [state.factoryAssets]);

  const handleAddSubFac = (e: React.FormEvent) => {
    e.preventDefault();
    addSubcontractFactory({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      name: sfName.trim(),
      location: sfLocation.trim(),
      specialty: sfSpecialty.trim(),
      contactPerson: sfContact.trim(),
      phone: sfPhone.trim(),
      capacityPerDay: 2500,
      rating: 4.5,
      complianceStatus: 'Verified',
    });
    setSubFacOpen(false);
    setSfName('');
  };

  const handleAddWO = (e: React.FormEvent) => {
    e.preventDefault();
    const fac = state.subcontractFactories.find((f) => f.id === woFacId);
    const ord = state.orders.find((o) => o.orderCode === woOrderCode);
    const qty = Math.max(1, Number(woQty) || 0);
    const rate = Math.max(0, Number(woRate) || 0);
    addSubcontractWorkOrder({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      subcontractFactoryId: woFacId,
      subcontractFactoryName: fac?.name || 'Partner Factory',
      orderCode: woOrderCode,
      styleNumber: ord?.styleNumber || 'STYLE',
      process: woProcess,
      issuedQty: qty,
      returnedGoodQty: 0,
      rejectedQty: 0,
      materialIssuedSummary: woMaterial,
      materialReturnedSummary: 'Pending return',
      ratePerPcBdt: rate,
      totalCostBdt: qty * rate,
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      status: 'Open',
    });
    setWoOpen(false);
  };

  const handleAddGate = (e: React.FormEvent) => {
    e.preventDefault();
    addGateVehicle({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      vehicleNumber: vehNo.trim().toUpperCase(),
      vehicleType: vehType,
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      purpose,
      referenceNo: vehRef.trim() || undefined,
      entryTime: new Date().toISOString().replace('T', ' ').slice(0, 16),
      guardName: 'Main Gate Security',
    });
    setGateOpen(false);
    setVehNo('');
    setDriverName('');
  };

  const handleAddSpare = (e: React.FormEvent) => {
    e.preventDefault();
    addSparePart({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      partCode: spCode.trim(),
      name: spName.trim(),
      machineType: spMachine.trim(),
      availableQty: Math.max(0, Number(spQty) || 0),
      reorderLevel: Math.max(1, Number(spReorder) || 1),
      unitPriceBdt: Math.max(0, Number(spPrice) || 0),
      location: 'Maintenance Store A',
    });
    setSpOpen(false);
    setSpCode('');
    setSpName('');
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    addFactoryAsset({
      factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
      assetCode: astCode.trim(),
      name: astName.trim(),
      category: astCat,
      purchaseDate: new Date().toISOString().slice(0, 10),
      purchaseCostBdt: Math.max(0, Number(astCost) || 0),
      salvageValueBdt: Math.max(0, Number(astSalvage) || 0),
      usefulLifeYears: Math.max(1, Number(astLife) || 1),
      depreciationMethod: astMethod,
      location: 'Ashulia Unit 1',
      status: 'Active',
    });
    setAstOpen(false);
    setAstCode('');
    setAstName('');
  };

  return (
    <div>
      <PageHeader
        title="Subcontract, Gate, Spare Parts & Assets"
        subtitle="Manage subcontract work orders, vehicle gate entry/exit, spare parts stock, asset depreciation, and internal approval queue."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Subcontract Work Orders" value={state.subcontractWorkOrders.length} meta={`${state.subcontractFactories.length} verified partners`} />
        <KpiCard label="Vehicles Inside Gate" value={vehiclesInside} meta={`${state.gateVehicles.length} total logs`} tone={vehiclesInside > 0 ? 'warning' : 'neutral'} />
        <KpiCard label="Low Spare Parts" value={lowSpares} meta={`${state.spareParts.length} SKUs tracked`} tone={lowSpares > 0 ? 'danger' : 'positive'} />
        <KpiCard label="Asset Net Book Value" value={fmt(totalBookValue)} meta={`${pendingApprovals.length} pending approvals`} tone="positive" />
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 mb-5">
        {([
          ['subcontract', 'Subcontract'],
          ['gate', 'Vehicle Gate'],
          ['spares', 'Spare Parts'],
          ['assets', 'Assets & Depreciation'],
          ['approvals', `Approvals (${pendingApprovals.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
              tab === key
                ? 'border-navy-800 text-navy-900 dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'subcontract' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondaryBtnCls} onClick={() => setSubFacOpen(true)}>
              <Plus className="h-4 w-4" /> Add Partner Factory
            </button>
            <button type="button" className={primaryBtnCls} onClick={() => setWoOpen(true)}>
              <Plus className="h-4 w-4" /> New Work Order
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>WO No</th>
                  <th className={tableThCls}>Partner / Process</th>
                  <th className={tableThCls}>Order</th>
                  <th className={tableThCls}>Issued / Returned / Rej</th>
                  <th className={tableThCls}>Material Flow</th>
                  <th className={tableThCls}>Cost</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Action</th>
                </tr>
              </thead>
              <tbody>
                {state.subcontractWorkOrders.map((wo) => (
                  <tr key={wo.id}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{wo.workOrderNo}</td>
                    <td className={tableTdCls}>
                      <div className="font-medium">{wo.subcontractFactoryName}</div>
                      <div className="text-[11px] text-slate-500">{wo.process} · Due {wo.dueDate}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono`}>{wo.orderCode}</td>
                    <td className={`${tableTdCls} font-mono`}>
                      {wo.issuedQty} / <span className="text-emerald-700 dark:text-emerald-400">{wo.returnedGoodQty}</span> / <span className="text-rose-600">{wo.rejectedQty}</span>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80 whitespace-normal min-w-[210px] max-w-[260px] leading-snug">
                      <div>Out: {wo.materialIssuedSummary}</div>
                      <div className="text-slate-500 mt-0.5">In: {wo.materialReturnedSummary}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{fmt(wo.totalCostBdt)}</td>
                    <td className={tableTdCls}><StatusText status={wo.status} /></td>
                    <td className={tableTdCls}>
                      {wo.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => recordSubcontractReturn(wo.id, Math.max(0, wo.issuedQty - wo.returnedGoodQty - wo.rejectedQty), 0, 'Full return verified at store')}
                          className="rounded border border-emerald-300 dark:border-emerald-800 px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                        >
                          Receive Return
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'gate' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" className={primaryBtnCls} onClick={() => setGateOpen(true)}>
              <Truck className="h-4 w-4" /> Log Vehicle Entry
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>Entry No</th>
                  <th className={tableThCls}>Vehicle / Type</th>
                  <th className={tableThCls}>Driver</th>
                  <th className={tableThCls}>Purpose / Ref</th>
                  <th className={tableThCls}>Entry / Exit Time</th>
                  <th className={tableThCls}>Status</th>
                  <th className={tableThCls}>Action</th>
                </tr>
              </thead>
              <tbody>
                {state.gateVehicles.map((v) => (
                  <tr key={v.id}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{v.entryNo}</td>
                    <td className={tableTdCls}>
                      <div className="font-medium font-mono">{v.vehicleNumber}</div>
                      <div className="text-[11px] text-slate-500">{v.vehicleType}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{v.driverName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{v.driverPhone}</div>
                    </td>
                    <td className={tableTdCls}>
                      <div>{v.purpose}</div>
                      <div className="font-mono text-[11px] text-slate-500">{v.referenceNo || '—'}</div>
                    </td>
                    <td className={`${tableTdCls} font-mono text-[11px]`}>
                      <div>In: {v.entryTime}</div>
                      <div className="text-slate-500">Out: {v.exitTime || 'Inside premises'}</div>
                    </td>
                    <td className={tableTdCls}>
                      <StatusText status={v.status} tone={v.status === 'Inside' ? 'warning' : 'positive'} />
                    </td>
                    <td className={tableTdCls}>
                      {v.status === 'Inside' && (
                        <button
                          type="button"
                          onClick={() => markGateVehicleExit(v.id)}
                          className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Mark Exit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'spares' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" className={primaryBtnCls} onClick={() => setSpOpen(true)}>
              <Plus className="h-4 w-4" /> Add Spare Part
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>Part Code</th>
                  <th className={tableThCls}>Name / Machine</th>
                  <th className={tableThCls}>Location</th>
                  <th className={tableThCls}>Available</th>
                  <th className={tableThCls}>Unit Cost</th>
                  <th className={tableThCls}>Stock Action</th>
                </tr>
              </thead>
              <tbody>
                {state.spareParts.map((sp) => {
                  const isLow = sp.availableQty <= sp.reorderLevel;
                  return (
                    <tr key={sp.id}>
                      <td className={`${tableTdCls} font-mono font-semibold`}>{sp.partCode}</td>
                      <td className={tableTdCls}>
                        <div className="font-medium">{sp.name}</div>
                        <div className="text-[11px] text-slate-500">{sp.machineType}</div>
                      </td>
                      <td className={tableTdCls}>{sp.location}</td>
                      <td className={`${tableTdCls} font-mono font-semibold ${isLow ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                        {sp.availableQty} {isLow ? `(Low ≤ ${sp.reorderLevel})` : ''}
                      </td>
                      <td className={`${tableTdCls} font-mono`}>{fmt(sp.unitPriceBdt)}</td>
                      <td className={tableTdCls}>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const r = adjustSparePartQty(sp.id, -1);
                              if (!r.ok) notify(r.error || 'Error', 'error');
                            }}
                            className="rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                          >
                            Issue -1
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustSparePartQty(sp.id, 5)}
                            className="rounded border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer"
                          >
                            Restock +5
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

      {tab === 'assets' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" className={primaryBtnCls} onClick={() => setAstOpen(true)}>
              <Plus className="h-4 w-4" /> Register Asset
            </button>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>Asset Code</th>
                  <th className={tableThCls}>Asset Name</th>
                  <th className={tableThCls}>Method / Life</th>
                  <th className={tableThCls}>Purchase Cost</th>
                  <th className={tableThCls}>Annual Dep.</th>
                  <th className={tableThCls}>Accumulated</th>
                  <th className={tableThCls}>Net Book Value</th>
                </tr>
              </thead>
              <tbody>
                {state.factoryAssets.map((a) => {
                  const elapsed = Math.max(0, new Date().getFullYear() - (Number(a.purchaseDate.slice(0, 4)) || new Date().getFullYear()));
                  const dep = calculateAssetDepreciation({
                    purchaseCostBdt: a.purchaseCostBdt,
                    salvageValueBdt: a.salvageValueBdt,
                    usefulLifeYears: a.usefulLifeYears,
                    method: a.depreciationMethod,
                    elapsedYears: elapsed,
                  });
                  return (
                    <tr key={a.id}>
                      <td className={`${tableTdCls} font-mono font-semibold`}>{a.assetCode}</td>
                      <td className={tableTdCls}>
                        <div className="font-medium">{a.name}</div>
                        <div className="text-[11px] text-slate-500">{a.category} · Bought {a.purchaseDate}</div>
                      </td>
                      <td className={tableTdCls}>
                        <div>{a.depreciationMethod}</div>
                        <div className="text-[11px] text-slate-500">{a.usefulLifeYears} yrs life</div>
                      </td>
                      <td className={`${tableTdCls} font-mono`}>{fmt(a.purchaseCostBdt)}</td>
                      <td className={`${tableTdCls} font-mono`}>{fmt(dep.annualDepreciation)}</td>
                      <td className={`${tableTdCls} font-mono text-amber-700 dark:text-amber-400`}>{fmt(dep.accumulatedDepreciation)}</td>
                      <td className={`${tableTdCls} font-mono font-semibold text-emerald-700 dark:text-emerald-400`}>{fmt(dep.bookValue)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'approvals' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>Request No</th>
                <th className={tableThCls}>Type / Title</th>
                <th className={tableThCls}>Requested By</th>
                <th className={tableThCls}>Amount</th>
                <th className={tableThCls}>Required Role</th>
                <th className={tableThCls}>Status</th>
                <th className={tableThCls}>Decision</th>
              </tr>
            </thead>
            <tbody>
              {state.approvalRequests.map((req) => (
                <tr key={req.id}>
                  <td className={`${tableTdCls} font-mono font-semibold`}>{req.requestNo}</td>
                  <td className={tableTdCls}>
                    <div className="font-medium">{req.title}</div>
                    <div className="text-[11px] text-slate-500">{req.type} · {req.requestedAt}</div>
                  </td>
                  <td className={tableTdCls}>{req.requestedBy}</td>
                  <td className={`${tableTdCls} font-mono font-semibold`}>{req.amountBdt ? fmt(req.amountBdt) : '—'}</td>
                  <td className={tableTdCls}>{req.requiredRole}</td>
                  <td className={tableTdCls}><StatusText status={req.status} /></td>
                  <td className={tableTdCls}>
                    {req.status === 'Pending' ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => (req.mfaRequired ? setMfaReq(req) : decideApprovalRequest(req.id, 'Approved', 'Approved via queue'))}
                          className="inline-flex items-center gap-1 rounded bg-emerald-700 hover:bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          {req.mfaRequired ? <ShieldCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => decideApprovalRequest(req.id, 'Rejected', 'Rejected via queue')}
                          className="inline-flex items-center gap-1 rounded border border-rose-300 dark:border-rose-800 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500">{req.decisionBy} ({req.decisionAt})</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Partner modal */}
      <Modal open={subFacOpen} title="Add Subcontract Partner Factory" onClose={() => setSubFacOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleAddSubFac} className="space-y-3">
          <div><label className={labelCls} htmlFor="sf-n">Factory Name *</label><input id="sf-n" className={inputCls} value={sfName} onChange={(e) => setSfName(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls} htmlFor="sf-l">Location</label><input id="sf-l" className={inputCls} value={sfLocation} onChange={(e) => setSfLocation(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="sf-s">Specialty</label><input id="sf-s" className={inputCls} value={sfSpecialty} onChange={(e) => setSfSpecialty(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="sf-c">Contact Person</label><input id="sf-c" className={inputCls} value={sfContact} onChange={(e) => setSfContact(e.target.value)} required /></div>
            <div><label className={labelCls} htmlFor="sf-p">Phone</label><input id="sf-p" className={inputCls} value={sfPhone} onChange={(e) => setSfPhone(e.target.value)} required /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setSubFacOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Partner</button>
          </div>
        </form>
      </Modal>

      {/* Work Order modal */}
      <Modal open={woOpen} title="New Subcontract Work Order" onClose={() => setWoOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleAddWO} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="wo-fac">Partner Factory</label>
              <select id="wo-fac" className={inputCls} value={woFacId} onChange={(e) => setWoFacId(e.target.value)}>
                {state.subcontractFactories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="wo-ord">Order</label>
              <select id="wo-ord" className={inputCls} value={woOrderCode} onChange={(e) => setWoOrderCode(e.target.value)}>
                {state.orders.map((o) => <option key={o.id} value={o.orderCode}>{o.orderCode}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="wo-proc">Process</label>
              <select id="wo-proc" className={inputCls} value={woProcess} onChange={(e) => setWoProcess(e.target.value as SubcontractWorkOrder['process'])}>
                {['Cutting', 'Sewing', 'Washing', 'Printing', 'Embroidery', 'Finishing'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className={labelCls} htmlFor="wo-qty">Qty</label><input id="wo-qty" type="number" className={inputCls} value={woQty} onChange={(e) => setWoQty(e.target.value)} required /></div>
              <div><label className={labelCls} htmlFor="wo-rate">Rate (৳)</label><input id="wo-rate" type="number" className={inputCls} value={woRate} onChange={(e) => setWoRate(e.target.value)} required /></div>
            </div>
          </div>
          <div><label className={labelCls} htmlFor="wo-mat">Material Issued Summary</label><input id="wo-mat" className={inputCls} value={woMaterial} onChange={(e) => setWoMaterial(e.target.value)} required /></div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setWoOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Create Work Order</button>
          </div>
        </form>
      </Modal>

      {/* Gate Vehicle modal */}
      <Modal open={gateOpen} title="Log Vehicle Gate Entry" onClose={() => setGateOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleAddGate} className="grid grid-cols-2 gap-3">
          <div><label className={labelCls} htmlFor="gt-no">Vehicle Number *</label><input id="gt-no" className={inputCls} placeholder="DHAKA-METRO-TA-11-4520" value={vehNo} onChange={(e) => setVehNo(e.target.value)} required /></div>
          <div>
            <label className={labelCls} htmlFor="gt-type">Type</label>
            <select id="gt-type" className={inputCls} value={vehType} onChange={(e) => setVehType(e.target.value as GateVehicleLog['vehicleType'])}>
              {['Truck', 'Covered Van', 'Pickup', 'Staff Bus', 'Visitor Car'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div><label className={labelCls} htmlFor="gt-drv">Driver Name *</label><input id="gt-drv" className={inputCls} value={driverName} onChange={(e) => setDriverName(e.target.value)} required /></div>
          <div><label className={labelCls} htmlFor="gt-ph">Driver Phone *</label><input id="gt-ph" className={inputCls} value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} required /></div>
          <div>
            <label className={labelCls} htmlFor="gt-purp">Purpose</label>
            <select id="gt-purp" className={inputCls} value={purpose} onChange={(e) => setPurpose(e.target.value as GateVehicleLog['purpose'])}>
              {['Material Delivery', 'Finished Goods Export', 'Subcontract Dispatch', 'Waste Removal', 'Visitor'].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div><label className={labelCls} htmlFor="gt-ref">Challan / PO Ref</label><input id="gt-ref" className={inputCls} value={vehRef} onChange={(e) => setVehRef(e.target.value)} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setGateOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Log Entry</button>
          </div>
        </form>
      </Modal>

      {/* Spare part modal */}
      <Modal open={spOpen} title="Add Maintenance Spare Part" onClose={() => setSpOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleAddSpare} className="grid grid-cols-2 gap-3">
          <div><label className={labelCls} htmlFor="sp-c">Part Code *</label><input id="sp-c" className={inputCls} value={spCode} onChange={(e) => setSpCode(e.target.value)} required /></div>
          <div><label className={labelCls} htmlFor="sp-n">Name *</label><input id="sp-n" className={inputCls} value={spName} onChange={(e) => setSpName(e.target.value)} required /></div>
          <div className="col-span-2"><label className={labelCls} htmlFor="sp-m">Machine Type</label><input id="sp-m" className={inputCls} value={spMachine} onChange={(e) => setSpMachine(e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="sp-q">Initial Qty</label><input id="sp-q" type="number" className={inputCls} value={spQty} onChange={(e) => setSpQty(e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="sp-r">Reorder Level</label><input id="sp-r" type="number" className={inputCls} value={spReorder} onChange={(e) => setSpReorder(e.target.value)} /></div>
          <div className="col-span-2"><label className={labelCls} htmlFor="sp-p">Unit Price (৳)</label><input id="sp-p" type="number" className={inputCls} value={spPrice} onChange={(e) => setSpPrice(e.target.value)} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setSpOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Part</button>
          </div>
        </form>
      </Modal>

      {/* Asset modal */}
      <Modal open={astOpen} title="Register Factory Fixed Asset" onClose={() => setAstOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleAddAsset} className="grid grid-cols-2 gap-3">
          <div><label className={labelCls} htmlFor="as-c">Asset Code *</label><input id="as-c" className={inputCls} value={astCode} onChange={(e) => setAstCode(e.target.value)} required /></div>
          <div><label className={labelCls} htmlFor="as-n">Asset Name *</label><input id="as-n" className={inputCls} value={astName} onChange={(e) => setAstName(e.target.value)} required /></div>
          <div>
            <label className={labelCls} htmlFor="as-cat">Category</label>
            <select id="as-cat" className={inputCls} value={astCat} onChange={(e) => setAstCat(e.target.value as FactoryAsset['category'])}>
              {['Machinery', 'Generator', 'Boiler', 'Vehicle', 'IT & ERP', 'Building Fixture'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="as-mth">Method</label>
            <select id="as-mth" className={inputCls} value={astMethod} onChange={(e) => setAstMethod(e.target.value as FactoryAsset['depreciationMethod'])}>
              <option value="Straight-Line">Straight-Line</option>
              <option value="Declining Balance">Declining Balance</option>
            </select>
          </div>
          <div><label className={labelCls} htmlFor="as-cost">Purchase Cost (৳)</label><input id="as-cost" type="number" className={inputCls} value={astCost} onChange={(e) => setAstCost(e.target.value)} required /></div>
          <div><label className={labelCls} htmlFor="as-salv">Salvage Value (৳)</label><input id="as-salv" type="number" className={inputCls} value={astSalvage} onChange={(e) => setAstSalvage(e.target.value)} required /></div>
          <div className="col-span-2"><label className={labelCls} htmlFor="as-life">Useful Life (Years)</label><input id="as-life" type="number" className={inputCls} value={astLife} onChange={(e) => setAstLife(e.target.value)} required /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className={secondaryBtnCls} onClick={() => setAstOpen(false)}>Cancel</button>
            <button type="submit" className={primaryBtnCls}>Save Asset</button>
          </div>
        </form>
      </Modal>

      <MfaChallengeModal
        open={Boolean(mfaReq)}
        actionTitle={mfaReq?.title || 'Approve Request'}
        amountLabel={mfaReq?.amountBdt ? fmt(mfaReq.amountBdt) : undefined}
        onCancel={() => setMfaReq(null)}
        onVerified={(ts) => {
          if (mfaReq) decideApprovalRequest(mfaReq.id, 'Approved', 'Approved with MFA verification', ts);
          setMfaReq(null);
        }}
      />
    </div>
  );
}
