import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  Factory,
  Boxes,
  Calculator,
  Scissors,
  UserCheck,
  ShieldCheck,
  ShoppingCart,
  Ship,
  Landmark,
  Wrench,
  BarChart3,
  Settings,
  Menu,
  X,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  UserCircle,
  FileText,
  Building2,
} from 'lucide-react';
import { CurrencyCode, ModuleKey } from '../types/erp';
import { useERP } from '../context/ERPContext';
import { t } from '../utils/i18n';
import { ASSETS } from '../data/seedData';

interface NavGroup {
  groupKey: string;
  items: { key: ModuleKey; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'group_core',
    items: [
      { key: 'dashboard', icon: LayoutDashboard },
      { key: 'reports', icon: BarChart3 },
    ],
  },
  {
    groupKey: 'group_merchandising',
    items: [
      { key: 'buyers', icon: Users },
      { key: 'orders', icon: ClipboardList },
      { key: 'costing', icon: Calculator },
      { key: 'fabric_booking', icon: Scissors },
      { key: 'purchase', icon: ShoppingCart },
    ],
  },
  {
    groupKey: 'group_factory',
    items: [
      { key: 'production', icon: Factory },
      { key: 'inventory', icon: Boxes },
      { key: 'quality', icon: ShieldCheck },
      { key: 'shipment', icon: Ship },
      { key: 'commercial_lc', icon: FileText },
      { key: 'maintenance', icon: Wrench },
      { key: 'factory_ops', icon: Building2 },
    ],
  },
  {
    groupKey: 'group_admin',
    items: [
      { key: 'hr_payroll', icon: UserCheck },
      { key: 'bank_payroll', icon: CreditCard },
      { key: 'employee_portal', icon: UserCircle },
      { key: 'accounts', icon: Landmark },
      { key: 'settings', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    user,
    isDemoSession,
    darkMode,
    activeModule,
    globalSearch,
    toasts,
    setActiveModule,
    setGlobalSearch,
    toggleDarkMode,
    setLanguage,
    setDisplayCurrency,
    setActiveFactory,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
    dismissToast,
  } = useERP();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const lang = state.company.language;
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const handleSelectModule = (mod: ModuleKey) => {
    setActiveModule(mod);
    setMobileOpen(false);
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      {/* Brand header */}
      <div className="border-b border-white/10 px-3 pt-3 pb-2.5 shrink-0">
        {!collapsed || isMobile ? (
          <div className="space-y-2">
            {state.company.logoUrl ? (
              <div className="overflow-hidden rounded-md border border-amber-300/25 bg-[#0a3525] shadow-sm">
                <img
                  src={state.company.logoUrl}
                  alt={`${state.company.shortName} logo`}
                  className="block w-full h-auto object-contain"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2.5 px-1 py-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300/40 bg-[#0a3525] text-amber-100 text-xs font-bold shrink-0">
                  {state.company.logoText}
                </div>
                <div className="text-sm font-bold text-white tracking-tight truncate">
                  {state.company.shortName} ERP
                </div>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-300 truncate">
                  {state.company.shortName} ERP · {isDemoSession ? t('demo_mode', lang) : t('live_mode', lang)}
                </div>
              </div>
              {isMobile ? (
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCollapsed((c) => !c)}
                  aria-label="Collapse sidebar"
                  className="hidden lg:flex rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <div
              title={`${state.company.shortName} ERP`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-300/45 bg-[#0a3525] text-amber-100 text-xs font-bold tracking-wider shrink-0"
            >
              {state.company.logoText}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Expand sidebar"
              className="hidden lg:flex rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="ERP Navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupKey}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">
                {t(group.groupKey, lang)}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map(({ key, icon: Icon }) => {
                const active = activeModule === key;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => handleSelectModule(key)}
                      title={collapsed && !isMobile ? t(key, lang) : undefined}
                      className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 text-white'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && (
                        <span className="truncate">{t(key, lang)}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Profile Footer */}
      <div className="border-t border-white/10 p-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src={ASSETS.ownerAvatar}
            alt="User profile avatar"
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover shrink-0 bg-navy-700"
          />
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {user?.displayName || 'Tariq Rahman'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {state.currentRole}
              </div>
            </div>
          )}
          {(!collapsed || isMobile) && (
            <button
              type="button"
              onClick={logout}
              title={t('sign_out', lang)}
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        } sticky top-0 h-screen border-r border-slate-800`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[260px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent(true)}
          </div>
          <button
            type="button"
            aria-label="Close overlay"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-950/50"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-6 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={t('search_placeholder', lang)}
                aria-label="Global ERP search"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 py-1.5 pl-8 pr-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-navy-700 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Unit filter */}
            <select
              value={state.activeFactoryId}
              onChange={(e) => setActiveFactory(e.target.value)}
              aria-label="Select factory unit"
              className="hidden xl:block rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">{t('all_factories', lang)}</option>
              {state.factories.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            {/* Currency selector */}
            <select
              value={state.company.defaultCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
              aria-label="Display currency"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono"
            >
              <option value="BDT">BDT ৳</option>
              <option value="USD">USD $</option>
              <option value="EUR">EUR €</option>
              <option value="GBP">GBP £</option>
            </select>

            {/* Language toggle */}
            <button
              type="button"
              onClick={() => setLanguage(lang === 'en' ? 'bn' : 'en')}
              aria-label="Switch language between English and Bengali"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>

            {/* Light / Dark mode toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white font-mono">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {state.notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.targetModule) setActiveModule(n.targetModule);
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer ${
                          n.read ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {n.title}
                          </span>
                          <span
                            className={`text-[10px] font-semibold shrink-0 ${
                              n.severity === 'critical'
                                ? 'text-rose-700 dark:text-rose-400'
                                : n.severity === 'warning'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-sky-700 dark:text-sky-400'
                            }`}
                          >
                            {n.severity.toUpperCase()}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {n.message}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast stack */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
              toast.tone === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
                : toast.tone === 'info'
                ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100'
                : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss message"
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
