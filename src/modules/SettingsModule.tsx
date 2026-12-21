import React, { useState } from 'react';
import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { ALL_USER_ROLES, CurrencyCode, UserRole } from '../types/erp';
import { ASSETS } from '../data/seedData';
import { FIREBASE_PROJECT_INFO } from '../lib/firebase';
import {
  inputCls,
  labelCls,
  PageHeader,
  primaryBtnCls,
  secondaryBtnCls,
  tableTdCls,
  tableThCls,
} from '../components/ui/ERPPrimitives';

export function SettingsModule() {
  const { state, updateCompanyConfig, setCurrentRole, resetDemoData, restoreBackupState, firestoreConnected, notify } = useERP();
  const [form, setForm] = useState(state.company);
  const [tab, setTab] = useState<'company' | 'rbac' | 'audit' | 'backup' | 'firebase'>('company');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanyConfig(form);
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mihas-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Full JSON backup downloaded.');
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const res = restoreBackupState(parsed);
        if (!res.ok) notify(res.error || 'Backup restore failed.', 'error');
      } catch {
        notify('Invalid JSON backup file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please choose a valid image file (PNG, JPG, WebP, or SVG).', 'error');
      return;
    }
    if (file.size > 1024 * 1024) {
      notify('Logo image must be under 1 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <PageHeader
        title="Settings, RBAC & System Setup"
        subtitle="Company branding, currency exchange rates, Bangladesh labor law rules, role permissions, audit trail, and Firebase configuration."
        actions={
          <button type="button" className={secondaryBtnCls} onClick={resetDemoData}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        {([
          ['company', 'Company, Payroll & Rates'],
          ['rbac', 'Roles & Permissions'],
          ['audit', `Audit Trail (${state.auditLogs.length})`],
          ['backup', 'Backup & Recovery'],
          ['firebase', 'Firebase Setup'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === key ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'company' && (
        <form onSubmit={handleSave} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="w-full sm:w-64 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-[#0a3525] flex items-center justify-center min-h-[84px]">
              {form.logoUrl ? (
                <img
                  src={form.logoUrl}
                  alt="Company logo preview"
                  className="block w-full h-auto max-h-24 object-contain"
                />
              ) : (
                <span className="text-lg font-bold tracking-widest text-amber-100">
                  {form.logoText || 'MH'}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div>
                <label className={labelCls} htmlFor="set-logo-url">Company Logo URL</label>
                <input
                  id="set-logo-url"
                  className={inputCls}
                  value={form.logoUrl || ''}
                  placeholder="/assets/... or https://..."
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <label className={`${secondaryBtnCls} cursor-pointer`}>
                  <Upload className="h-3.5 w-3.5" />
                  Upload Logo
                  <input type="file" accept="image/*" className="sr-only" onChange={handleLogoUpload} />
                </label>
                <button
                  type="button"
                  className={secondaryBtnCls}
                  onClick={() => setForm({ ...form, logoUrl: ASSETS.companyLogo })}
                >
                  Use Default MIHAS Logo
                </button>
                {form.logoUrl && (
                  <button
                    type="button"
                    className={secondaryBtnCls}
                    onClick={() => setForm({ ...form, logoUrl: '' })}
                  >
                    Use Monogram Only
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div><label className={labelCls} htmlFor="set-name">Company Name</label><input id="set-name" className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className={labelCls} htmlFor="set-short">ERP Brand Name</label><input id="set-short" className={inputCls} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></div>
            <div><label className={labelCls} htmlFor="set-logo">Logo Monogram</label><input id="set-logo" maxLength={3} className={inputCls} value={form.logoText} onChange={(e) => setForm({ ...form, logoText: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className={labelCls} htmlFor="set-addr">Factory Address</label><input id="set-addr" className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div><label className={labelCls} htmlFor="set-bin">BIN / VAT Reg</label><input id="set-bin" className={inputCls} value={form.binNumber} onChange={(e) => setForm({ ...form, binNumber: e.target.value })} /></div>
            <div>
              <label className={labelCls} htmlFor="set-cur">Default Display Currency</label>
              <select id="set-cur" className={inputCls} value={form.defaultCurrency} onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value as CurrencyCode })}>
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
            <div><label className={labelCls} htmlFor="set-ot">Overtime Multiplier</label><input id="set-ot" type="number" step="0.1" className={`${inputCls} font-mono`} value={form.overtimeMultiplier} onChange={(e) => setForm({ ...form, overtimeMultiplier: Number(e.target.value) })} /></div>
            <div><label className={labelCls} htmlFor="set-wd">Working Days / Month</label><input id="set-wd" type="number" className={`${inputCls} font-mono`} value={form.workingDaysPerMonth} onChange={(e) => setForm({ ...form, workingDaysPerMonth: Number(e.target.value) })} /></div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold mb-3">Configurable Exchange Rates (1 unit in BDT ৳)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['USD', 'EUR', 'GBP'] as const).map((code) => (
                <div key={code}>
                  <label className={labelCls} htmlFor={`rate-${code}`}>1 {code} = BDT</label>
                  <input
                    id={`rate-${code}`}
                    type="number"
                    step="0.1"
                    className={`${inputCls} font-mono`}
                    value={form.exchangeRates[code]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        exchangeRates: { ...form.exchangeRates, [code]: Number(e.target.value) },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold mb-3">Payroll Rules, Approval Limits &amp; MFA Policy</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div><label className={labelCls} htmlFor="set-fb">Festival Bonus (% of Basic)</label><input id="set-fb" type="number" className={`${inputCls} font-mono`} value={form.festivalBonusPercent ?? 100} onChange={(e) => setForm({ ...form, festivalBonusPercent: Number(e.target.value) })} /></div>
              <div><label className={labelCls} htmlFor="set-ab">Attendance Bonus (BDT)</label><input id="set-ab" type="number" className={`${inputCls} font-mono`} value={form.attendanceBonusAmount ?? 500} onChange={(e) => setForm({ ...form, attendanceBonusAmount: Number(e.target.value) })} /></div>
              <div><label className={labelCls} htmlFor="set-bank">Default Salary Bank</label><input id="set-bank" className={inputCls} value={form.defaultBankName ?? 'Dutch-Bangla Bank PLC'} onChange={(e) => setForm({ ...form, defaultBankName: e.target.value })} /></div>
              <div><label className={labelCls} htmlFor="set-hrlim">HR Verification Limit (BDT)</label><input id="set-hrlim" type="number" className={`${inputCls} font-mono`} value={form.hrVerifyLimitBdt ?? 250000} onChange={(e) => setForm({ ...form, hrVerifyLimitBdt: Number(e.target.value) })} /></div>
              <div><label className={labelCls} htmlFor="set-aclim">Accounts Verification Limit (BDT)</label><input id="set-aclim" type="number" className={`${inputCls} font-mono`} value={form.accountsVerifyLimitBdt ?? 500000} onChange={(e) => setForm({ ...form, accountsVerifyLimitBdt: Number(e.target.value) })} /></div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.mfaRequiredForApprovals !== false}
                  onChange={(e) => setForm({ ...form, mfaRequiredForApprovals: e.target.checked })}
                />
                Require MFA Step-Up for Owner &amp; Bank Approvals
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className={primaryBtnCls}>
              <Save className="h-3.5 w-3.5" />
              Save Settings
            </button>
          </div>
        </form>
      )}

      {tab === 'rbac' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Simulate / Test Active User Role</div>
              <div className="text-xs text-slate-500">Verify restricted HR/Payroll &amp; Finance access across all 13 ERP roles.</div>
            </div>
            <select
              aria-label="Active ERP role"
              value={state.currentRole}
              onChange={(e) => setCurrentRole(e.target.value as UserRole)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
            >
              {ALL_USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className={tableThCls}>Role</th>
                    <th className={tableThCls}>View</th>
                    <th className={tableThCls}>Create</th>
                    <th className={tableThCls}>Edit</th>
                    <th className={tableThCls}>Approve</th>
                    <th className={tableThCls}>Export</th>
                    <th className={tableThCls}>Delete</th>
                    <th className={tableThCls}>Finance</th>
                    <th className={tableThCls}>HR/Payroll</th>
                  </tr>
                </thead>
                <tbody>
                  {state.rolePermissions.map((rp) => (
                    <tr key={rp.role}>
                      <td className={`${tableTdCls} font-semibold`}>{rp.role}</td>
                      <td className={tableTdCls}>{rp.view ? 'Yes' : 'No'}</td>
                      <td className={tableTdCls}>{rp.create ? 'Yes' : 'No'}</td>
                      <td className={tableTdCls}>{rp.edit ? 'Yes' : 'No'}</td>
                      <td className={tableTdCls}>{rp.approve ? 'Yes' : 'No'}</td>
                      <td className={tableTdCls}>{rp.export ? 'Yes' : 'No'}</td>
                      <td className={tableTdCls}>{rp.delete ? 'Yes' : 'No'}</td>
                      <td className={tableTdCls}>{rp.restrictedFinance ? 'Restricted' : 'Allowed'}</td>
                      <td className={tableTdCls}>{rp.restrictedHR ? 'Restricted' : 'Allowed'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className={tableThCls}>Timestamp</th>
                <th className={tableThCls}>Actor / Role</th>
                <th className={tableThCls}>Module</th>
                <th className={tableThCls}>Action</th>
                <th className={tableThCls}>Details</th>
              </tr>
            </thead>
            <tbody>
              {state.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className={`${tableTdCls} font-mono text-[11px]`}>{log.timestamp}</td>
                  <td className={tableTdCls}>{log.actor} ({log.role})</td>
                  <td className={tableTdCls}>{log.module}</td>
                  <td className={`${tableTdCls} font-mono text-[11px] font-semibold`}>{log.action}</td>
                  <td className={tableTdCls}>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'backup' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">System Backup &amp; Recovery</h3>
            <p className="mt-1 text-slate-600 dark:text-slate-300">
              Export a complete JSON snapshot of buyers, orders, payroll, bank batches, accounting journals, subcontract orders, and audit logs. Restoring validates structure before applying and appends a permanent audit trail entry.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primaryBtnCls} onClick={handleDownloadBackup}>
              <Download className="h-4 w-4" />
              Download Full JSON Backup
            </button>
            <label className={`${secondaryBtnCls} cursor-pointer`}>
              <Upload className="h-4 w-4" />
              Restore from JSON Backup
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleRestoreBackup} />
            </label>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 text-slate-600 dark:text-slate-300">
            <strong>Live Records in Snapshot:</strong> {state.orders.length} Orders · {state.employees.length} Employees · {state.payroll.length} Payroll rows · {state.bankBatches.length} Bank Batches · {state.journalEntries.length} Journals · {state.auditLogs.length} Audit entries.
          </div>
        </div>
      )}

      {tab === 'firebase' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div><span className="text-slate-500">Project ID</span><div className="font-mono font-semibold">{FIREBASE_PROJECT_INFO.projectId}</div></div>
            <div><span className="text-slate-500">Firestore Database ID</span><div className="font-mono font-semibold">{FIREBASE_PROJECT_INFO.databaseId}</div></div>
            <div><span className="text-slate-500">Auth Domain</span><div className="font-mono font-semibold">{FIREBASE_PROJECT_INFO.authDomain}</div></div>
            <div><span className="text-slate-500">Connection Status</span><div className="font-semibold">{firestoreConnected ? 'Connected to Firestore' : 'Sign in with Google for Live sync'}</div></div>
          </div>
          <div className="space-y-2 text-slate-600 dark:text-slate-300 leading-relaxed">
            <h4 className="font-semibold text-slate-900 dark:text-white">Database &amp; Deployment Reference</h4>
            <p>1. Security rules are authored in <code>/firestore.rules</code> with schema validation, role isolation (HR/Payroll &amp; Finance), balanced journal enforcement, and immutable audit/stock ledgers.</p>
            <p>2. Composite indexes are configured in <code>/firestore.indexes.json</code> for orders, production, stock transactions, quality inspections, journal entries, and attendance.</p>
            <p>3. Schema definitions are documented in <code>/firebase-blueprint.json</code> and adversarial security checks in <code>/security_spec.md</code>.</p>
            <p>4. Initial Admin account: sign in via Google Authentication with the provisioned owner email. Additional users can be assigned roles in the <code>users</code> collection by an Admin.</p>
          </div>
        </div>
      )}
    </div>
  );
}
