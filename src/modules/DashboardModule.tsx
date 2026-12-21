import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { useERP } from '../context/ERPContext';
import { KpiCard, PageHeader, StatusText, tableTdCls, tableThCls } from '../components/ui/ERPPrimitives';
import { convertCurrency } from '../utils/erpCalculations';
import { t } from '../utils/i18n';

const LIGHT_CHART_COLORS = ['#0f2942', '#2563eb', '#0d9488', '#d97706', '#64748b', '#7c3aed'];
const DARK_CHART_COLORS = ['#38bdf8', '#60a5fa', '#2dd4bf', '#f59e0b', '#a78bfa', '#94a3b8'];

export function DashboardModule() {
  const { state, fmt, setActiveModule, darkMode } = useERP();
  const lang = state.company.language;
  const fId = state.activeFactoryId;
  const chartColors = darkMode ? DARK_CHART_COLORS : LIGHT_CHART_COLORS;
  const tickColor = darkMode ? '#94a3b8' : '#64748b';
  const legendColor = darkMode ? '#cbd5e1' : '#334155';

  const metrics = useMemo(() => {
    const orders = fId === 'all' ? state.orders : state.orders.filter((o) => o.factoryId === fId);
    const prod = fId === 'all' ? state.productionEntries : state.productionEntries.filter((p) => p.factoryId === fId);
    const inv = fId === 'all' ? state.inventoryItems : state.inventoryItems.filter((i) => i.factoryId === fId);
    const emps = fId === 'all' ? state.employees : state.employees.filter((e) => e.factoryId === fId);
    const att = fId === 'all' ? state.attendance : state.attendance.filter((a) => a.factoryId === fId);
    const pos = fId === 'all' ? state.purchaseOrders : state.purchaseOrders.filter((p) => p.factoryId === fId);
    const qcs = fId === 'all' ? state.qualityInspections : state.qualityInspections.filter((q) => q.factoryId === fId);

    const runningOrders = orders.filter((o) => !['Completed', 'Cancelled', 'Shipped', 'Inquiry', 'Costing'].includes(o.status));
    const completedOrders = orders.filter((o) => o.status === 'Completed' || o.status === 'Shipped');
    const pendingOrders = orders.filter((o) => ['Inquiry', 'Sampling', 'Costing', 'Approved', 'Confirmed'].includes(o.status));

    const totalOrderValueBdt = orders.reduce(
      (sum, o) => sum + convertCurrency(o.totalValue, o.currency, 'BDT', state.company.exchangeRates),
      0
    );

    const dailyGood = prod.reduce((s, p) => s + p.goodQty, 0);
    const dailyTarget = prod.reduce((s, p) => s + p.targetQty, 0);
    const presentCount = att.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const absentCount = att.filter((a) => a.status === 'Absent' || a.status === 'Leave').length;

    const monthlySalaryBdt = state.payroll.reduce((s, p) => s + p.netPayable, 0);
    const stockValueBdt = inv.reduce((s, i) => s + i.availableQty * i.unitPrice, 0);
    const lowStockItems = inv.filter((i) => i.availableQty <= i.reorderLevel);
    const pendingPOs = pos.filter((p) => ['Requisition', 'Approved', 'Ordered'].includes(p.status));

    const totalSales = state.accounts.filter((a) => a.type === 'Revenue').reduce((s, a) => s + a.balance, 0);
    const totalExpenses = state.accounts.filter((a) => a.type === 'Expense').reduce((s, a) => s + a.balance, 0);
    const cashAndBank = state.accounts.filter((a) => a.code === '1010' || a.code === '1020').reduce((s, a) => s + a.balance, 0);
    const buyerReceivables = state.buyers.reduce(
      (s, b) => s + convertCurrency(b.outstandingBalance, b.currency, 'BDT', state.company.exchangeRates),
      0
    );
    const supplierPayables = state.suppliers.reduce((s, sp) => s + sp.outstandingBalance, 0);

    const totalInspected = qcs.reduce((s, q) => s + q.sampleQty, 0);
    const totalRejected = qcs.reduce((s, q) => s + q.rejectQty, 0);
    const rejectionRate = totalInspected > 0 ? Math.round((totalRejected / totalInspected) * 10000) / 100 : 0;

    const todayStr = '2026-12-21';
    const delayedOrders = orders.filter((o) => o.shipmentDate < todayStr && o.status !== 'Completed' && o.status !== 'Shipped');
    const upcomingShipments = orders
      .filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled')
      .sort((a, b) => a.shipmentDate.localeCompare(b.shipmentDate))
      .slice(0, 5);

    // Chart data: target vs actual by department
    const deptMap = new Map<string, { dept: string; Target: number; Actual: number }>();
    prod.forEach((p) => {
      const cur = deptMap.get(p.department) || { dept: p.department, Target: 0, Actual: 0 };
      cur.Target += p.targetQty;
      cur.Actual += p.goodQty;
      deptMap.set(p.department, cur);
    });

    // Chart data: category distribution
    const catMap = new Map<string, number>();
    orders.forEach((o) => {
      catMap.set(o.category, (catMap.get(o.category) || 0) + o.quantity);
    });

    // Payroll & Banking telemetry
    const paidSalaryBdt = state.payroll.filter((p) => p.status === 'Paid').reduce((s, p) => s + p.netPayable, 0);
    const pendingSalaryBdt = state.payroll.filter((p) => p.status === 'Pending' || p.status === 'Approved').reduce((s, p) => s + p.netPayable, 0);
    const failedSalaryBdt = state.payroll.filter((p) => p.status === 'Failed').reduce((s, p) => s + p.netPayable, 0);
    const totalOtCostBdt = state.payroll.reduce((s, p) => s + p.overtimeAmount, 0);
    const bankOnlyBalance = state.accounts.filter((a) => a.code === '1020').reduce((s, a) => s + a.balance, 0);
    const cashOnlyBalance = state.accounts.filter((a) => a.code === '1010').reduce((s, a) => s + a.balance, 0);

    const deptSalaryMap = new Map<string, number>();
    state.payroll.forEach((p) => {
      deptSalaryMap.set(p.department, (deptSalaryMap.get(p.department) || 0) + p.netPayable);
    });
    const deptSalaryData = Array.from(deptSalaryMap.entries()).map(([dept, Salary]) => ({ dept, Salary: Math.round(Salary) }));

    const orderProfitRows = orders.slice(0, 5).map((o) => {
      const revenueBdt = convertCurrency(o.totalValue, o.currency, 'BDT', state.company.exchangeRates);
      const allocatedLabor = state.payroll.filter((p) => p.orderCode === o.orderCode).reduce((s, p) => s + p.netPayable, 0);
      const estMaterialAndCm = revenueBdt * 0.72;
      const estProfit = revenueBdt - estMaterialAndCm - allocatedLabor;
      return { orderCode: o.orderCode, buyerName: o.buyerName, revenueBdt, allocatedLabor, estProfit };
    });

    return {
      totalBuyers: state.buyers.length,
      totalOrders: orders.length,
      runningOrders: runningOrders.length,
      completedOrders: completedOrders.length,
      pendingOrders: pendingOrders.length,
      totalOrderValueBdt,
      dailyGood,
      dailyTarget,
      totalEmployees: emps.length,
      presentCount,
      absentCount,
      monthlySalaryBdt,
      paidSalaryBdt,
      pendingSalaryBdt,
      failedSalaryBdt,
      totalOtCostBdt,
      bankOnlyBalance,
      cashOnlyBalance,
      stockValueBdt,
      lowStockItems,
      pendingPOs: pendingPOs.length,
      totalSales,
      totalExpenses,
      estimatedProfit: totalSales - totalExpenses,
      cashAndBank,
      buyerReceivables,
      supplierPayables,
      rejectionRate,
      delayedOrders,
      upcomingShipments,
      deptChartData: Array.from(deptMap.values()),
      catChartData: Array.from(catMap.entries()).map(([name, value]) => ({ name, value })),
      deptSalaryData,
      orderProfitRows,
    };
  }, [fId, state]);

  const achievementPct = metrics.dailyTarget > 0 ? Math.round((metrics.dailyGood / metrics.dailyTarget) * 100) : 0;

  return (
    <div>
      <PageHeader
        title={t('dashboard', lang)}
        subtitle={`${state.company.name} · ${state.company.timezone} · ${
          state.activeFactoryId === 'all'
            ? `${state.factories.length} active units`
            : state.factories.find((f) => f.id === state.activeFactoryId)?.name
        }`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setActiveModule('orders')}
              className="rounded-lg bg-navy-800 hover:bg-navy-700 dark:bg-sky-600 dark:hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              + New Buyer Order
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('production')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Log Production
            </button>
          </>
        }
      />

      {/* Executive KPI Strip 1: Commercial & Orders */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
        <KpiCard label={t('total_buyers', lang)} value={metrics.totalBuyers} meta="Active accounts" onClick={() => setActiveModule('buyers')} />
        <KpiCard label={t('total_orders', lang)} value={metrics.totalOrders} meta={`${metrics.runningOrders} running · ${metrics.pendingOrders} pending`} onClick={() => setActiveModule('orders')} />
        <KpiCard label={t('order_value', lang)} value={fmt(metrics.totalOrderValueBdt, 'BDT')} meta={`${metrics.completedOrders} completed`} tone="positive" onClick={() => setActiveModule('orders')} />
        <KpiCard label={t('daily_production', lang)} value={metrics.dailyGood.toLocaleString()} meta={`${achievementPct}% of ${metrics.dailyTarget.toLocaleString()} target`} tone={achievementPct >= 90 ? 'positive' : 'warning'} onClick={() => setActiveModule('production')} />
        <KpiCard label={t('stock_value', lang)} value={fmt(metrics.stockValueBdt, 'BDT')} meta={`${metrics.lowStockItems.length} low stock alerts`} tone={metrics.lowStockItems.length > 0 ? 'warning' : 'positive'} onClick={() => setActiveModule('inventory')} />
        <KpiCard label={t('rejection_rate', lang)} value={`${metrics.rejectionRate}%`} meta={`${metrics.pendingPOs} pending POs`} tone={metrics.rejectionRate <= 2 ? 'positive' : 'danger'} onClick={() => setActiveModule('quality')} />
      </div>

      {/* Executive KPI Strip 2: Finance & Workforce */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
        <KpiCard label={t('total_sales', lang)} value={fmt(metrics.totalSales, 'BDT')} meta="Posted export ledger" tone="positive" onClick={() => setActiveModule('accounts')} />
        <KpiCard label={t('total_expenses', lang)} value={fmt(metrics.totalExpenses, 'BDT')} meta="Material + Payroll + OH" onClick={() => setActiveModule('accounts')} />
        <KpiCard label={t('estimated_profit', lang)} value={fmt(metrics.estimatedProfit, 'BDT')} meta={`Annualized: ${fmt(metrics.estimatedProfit * 12, 'BDT')}`} tone={metrics.estimatedProfit >= 0 ? 'positive' : 'danger'} onClick={() => setActiveModule('accounts')} />
        <KpiCard label={t('cash_bank_balance', lang)} value={fmt(metrics.cashAndBank, 'BDT')} meta="Cash & DBBL LC account" onClick={() => setActiveModule('accounts')} />
        <KpiCard label={t('buyer_receivables', lang)} value={fmt(metrics.buyerReceivables, 'BDT')} meta={`Payables: ${fmt(metrics.supplierPayables, 'BDT')}`} tone="warning" onClick={() => setActiveModule('buyers')} />
        <KpiCard label={t('employees_present', lang)} value={`${metrics.presentCount} / ${metrics.totalEmployees}`} meta={`${metrics.absentCount} away · Payroll ${fmt(metrics.monthlySalaryBdt, 'BDT')}`} onClick={() => setActiveModule('hr_payroll')} />
      </div>

      {/* Executive KPI Strip 3: Payroll & Banking Controls */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <KpiCard label={t('paid_salary', lang)} value={fmt(metrics.paidSalaryBdt, 'BDT')} meta="Bank confirmed" tone="positive" onClick={() => setActiveModule('bank_payroll')} />
        <KpiCard label={t('pending_salary', lang)} value={fmt(metrics.pendingSalaryBdt, 'BDT')} meta="Awaiting payout" tone="warning" onClick={() => setActiveModule('bank_payroll')} />
        <KpiCard label={t('failed_salary', lang)} value={fmt(metrics.failedSalaryBdt, 'BDT')} meta="Needs bank retry" tone={metrics.failedSalaryBdt > 0 ? 'danger' : 'neutral'} onClick={() => setActiveModule('bank_payroll')} />
        <KpiCard label={t('overtime_cost', lang)} value={fmt(metrics.totalOtCostBdt, 'BDT')} meta="2× Basic / 208h" onClick={() => setActiveModule('hr_payroll')} />
        <KpiCard label="Bank Balance (1020)" value={fmt(metrics.bankOnlyBalance, 'BDT')} meta="DBBL / LC Account" onClick={() => setActiveModule('accounts')} />
        <KpiCard label="Cash on Hand (1010)" value={fmt(metrics.cashOnlyBalance, 'BDT')} meta="Factory Petty Cash" onClick={() => setActiveModule('accounts')} />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
        <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Production Target vs. Good Achievement
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live department aggregates excluding rejects &amp; alterations
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.deptChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="dept" tick={{ fontSize: 12, fill: tickColor }} />
                <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: legendColor }} formatter={(val) => <span style={{ color: legendColor }}>{val}</span>} />
                <Bar dataKey="Target" fill={darkMode ? '#64748b' : '#94a3b8'} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actual" fill={darkMode ? '#38bdf8' : '#0f2942'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Order Quantity by Product Category
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Denim, Knit, Gabardine, Woven &amp; Panjabi mix
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.catChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {metrics.catChartData.map((_, idx) => (
                    <Cell key={idx} fill={chartColors[idx % chartColors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [`${Number(v).toLocaleString()} pcs`, 'Volume']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: legendColor }} formatter={(val) => <span style={{ color: legendColor }}>{val}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department-wise Salary Expense & Order-wise Profit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
        <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Department-wise Salary Expense
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Live payroll distribution (BDT)
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.deptSalaryData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="dept" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip
                  formatter={(v) => [fmt(Number(v), 'BDT'), 'Salary']}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8, color: '#f8fafc', fontSize: 12 }}
                />
                <Bar dataKey="Salary" fill={darkMode ? '#2dd4bf' : '#0d9488'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Order-wise Profit &amp; Labor Allocation Estimate
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('accounts')}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
            >
              Open P&amp;L Ledger
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Order</th>
                  <th className={tableThCls}>Buyer</th>
                  <th className={tableThCls}>Order Value</th>
                  <th className={tableThCls}>Direct Labor</th>
                  <th className={tableThCls}>Est. Profit</th>
                </tr>
              </thead>
              <tbody>
                {metrics.orderProfitRows.map((row) => (
                  <tr key={row.orderCode}>
                    <td className={`${tableTdCls} font-mono font-semibold`}>{row.orderCode}</td>
                    <td className={tableTdCls}>{row.buyerName}</td>
                    <td className={`${tableTdCls} font-mono`}>{fmt(row.revenueBdt, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono`}>{fmt(row.allocatedLabor, 'BDT')}</td>
                    <td className={`${tableTdCls} font-mono font-semibold ${row.estProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                      {fmt(row.estProfit, 'BDT')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom Operational Tables: Upcoming Shipments & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('upcoming_shipments', lang)} ({metrics.delayedOrders.length} delayed)
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('orders')}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
            >
              View all orders
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>Order</th>
                  <th className={tableThCls}>Buyer / Style</th>
                  <th className={tableThCls}>Qty</th>
                  <th className={tableThCls}>Ex-Factory</th>
                  <th className={tableThCls}>Status</th>
                </tr>
              </thead>
              <tbody>
                {metrics.upcomingShipments.map((o) => {
                  const isLate = o.shipmentDate < '2026-12-21';
                  return (
                    <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className={`${tableTdCls} font-mono font-semibold`}>{o.orderCode}</td>
                      <td className={tableTdCls}>
                        <div className="font-medium text-slate-900 dark:text-white">{o.buyerName}</div>
                        <div className="text-[11px] text-slate-500">{o.styleNumber} · {o.category}</div>
                      </td>
                      <td className={`${tableTdCls} font-mono tabular-nums`}>{o.quantity.toLocaleString()}</td>
                      <td className={`${tableTdCls} font-mono tabular-nums ${isLate ? 'text-rose-700 dark:text-rose-400 font-semibold' : ''}`}>
                        {o.shipmentDate}{isLate ? ' (Delayed)' : ''}
                      </td>
                      <td className={tableTdCls}><StatusText status={o.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('low_stock', lang)}
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('inventory')}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
            >
              Open inventory
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {metrics.lowStockItems.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">
                All materials are currently above reorder thresholds.
              </div>
            ) : (
              metrics.lowStockItems.map((it) => (
                <div key={it.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {it.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {it.itemCode} · {it.supplierName}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <div className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                      {it.availableQty.toLocaleString()} {it.unit}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Min {it.reorderLevel.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
