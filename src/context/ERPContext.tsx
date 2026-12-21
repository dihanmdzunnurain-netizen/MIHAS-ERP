import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AttendanceRecord,
  AuditLogEntry,
  BankPaymentTransaction,
  BankSalaryBatch,
  BankTemplate,
  Buyer,
  CompanyConfig,
  ComplianceDocument,
  CostingSheet,
  CurrencyCode,
  Employee,
  EmployeeBankAccount,
  EmployeeLoan,
  ERPState,
  FabricBooking,
  FactoryAsset,
  FactoryDocument,
  GateVehicleLog,
  InternalApprovalRequest,
  InventoryItem,
  JournalEntry,
  LanguageCode,
  LCRecord,
  LeaveRequest,
  MachineAsset,
  ModuleKey,
  NoticeItem,
  Order,
  OrderStatus,
  PayrollRecord,
  PayrollWorkflowStage,
  ProductionEntry,
  PurchaseOrder,
  QualityInspection,
  ShipmentRecord,
  SparePart,
  StockTxType,
  SubcontractFactory,
  SubcontractWorkOrder,
  Supplier,
  UserRole,
} from '../types/erp';
import { ASSETS, createSeedERPState } from '../data/seedData';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import {
  appendAuditLogToFirestore,
  ensureUserProfileInFirestore,
  saveBuyerToFirestore,
  saveFactoryDocToFirestore,
  saveJournalEntryToFirestore,
  saveOrderToFirestore,
  saveProductionEntryToFirestore,
} from '../lib/firestoreSync';
import {
  BankConfirmationInput,
  buildPaymentIdempotencyKey,
  buildPayrollAccrualJournal,
  canAdvancePayrollStage,
  computeNewStockBalance,
  convertCurrency,
  formatMoney,
  isDuplicateActivePayment,
  reconcileBankConfirmations,
} from '../utils/erpCalculations';

const STORAGE_KEY = 'dhakathread_erp_state_v1';
const THEME_KEY = 'dhakathread_erp_theme_v1';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface ERPContextValue {
  state: ERPState;
  user: User | null;
  authReady: boolean;
  isDemoSession: boolean;
  darkMode: boolean;
  activeModule: ModuleKey;
  globalSearch: string;
  toasts: ToastMessage[];
  firestoreConnected: boolean;
  setActiveModule: (mod: ModuleKey) => void;
  setGlobalSearch: (q: string) => void;
  toggleDarkMode: () => void;
  setLanguage: (lang: LanguageCode) => void;
  setDisplayCurrency: (cur: CurrencyCode) => void;
  setActiveFactory: (factoryId: string) => void;
  setCurrentRole: (role: UserRole) => void;
  signInWithGoogle: () => Promise<void>;
  enterDemoWorkspace: () => void;
  logout: () => Promise<void>;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  fmt: (amount: number, fromCurrency?: CurrencyCode, decimals?: number) => string;

  // Business actions
  addBuyer: (buyer: Omit<Buyer, 'id' | 'createdAt'>) => void;
  updateBuyer: (id: string, patch: Partial<Buyer>) => void;
  addOrder: (order: Omit<Order, 'id' | 'orderCode' | 'totalValue' | 'createdAt' | 'paidAmount' | 'shippedQty'>) => Order;
  updateOrderStatus: (id: string, status: OrderStatus) => void;
  toggleOrderApproval: (id: string, key: 'sampleApproved' | 'fabricApproved' | 'accessoriesApproved') => void;
  toggleOrderTna: (orderId: string, taskId: string) => void;
  addProductionEntry: (entry: Omit<ProductionEntry, 'id' | 'createdBy'>) => { ok: boolean; error?: string };
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => void;
  recordStockTransaction: (params: {
    itemId: string;
    txType: StockTxType;
    quantity: number;
    reference: string;
    orderCode?: string;
    note: string;
  }) => { ok: boolean; error?: string };
  saveCostingSheet: (sheet: Omit<CostingSheet, 'id' | 'date'>) => void;
  saveFabricBooking: (booking: Omit<FabricBooking, 'id' | 'bookingNo' | 'date'>) => void;
  addEmployee: (emp: Omit<Employee, 'id'>) => void;
  markAttendance: (record: Omit<AttendanceRecord, 'id'>) => void;
  generatePayrollForEmployee: (rec: Omit<PayrollRecord, 'id'>) => void;
  updatePayrollStatus: (id: string, status: PayrollRecord['status']) => void;
  advancePayrollStage: (
    id: string,
    targetStage: PayrollWorkflowStage,
    mfaVerifiedAt?: string
  ) => { ok: boolean; error?: string };
  togglePayrollLock: (id: string) => { ok: boolean; error?: string };
  postPayrollToAccounting: (id: string) => { ok: boolean; error?: string };
  upsertBankAccount: (acc: Omit<EmployeeBankAccount, 'id' | 'updatedAt'> & { id?: string }) => void;
  verifyBankAccount: (id: string, status: EmployeeBankAccount['verificationStatus']) => void;
  addBankTemplate: (tpl: Omit<BankTemplate, 'id'>) => void;
  createBankSalaryBatch: (params: {
    month: string;
    departmentFilter: string;
    bankName: string;
    templateId: string;
    payrollIds: string[];
  }) => { ok: boolean; error?: string; batch?: BankSalaryBatch; skippedDuplicates?: number };
  authorizeBankBatch: (batchId: string, mfaVerifiedAt?: string) => { ok: boolean; error?: string };
  markBankBatchExported: (batchId: string) => void;
  importBankConfirmations: (
    batchId: string,
    confirmations: BankConfirmationInput[]
  ) => { ok: boolean; paid: number; failed: number; ignored: { paymentRef: string; reason: string }[]; error?: string };
  retryFailedBankTransactions: (batchId: string) => { ok: boolean; retried: number; error?: string };
  addLoan: (loan: Omit<EmployeeLoan, 'id'>) => void;
  addLeaveRequest: (req: Omit<LeaveRequest, 'id' | 'appliedAt' | 'status'>) => void;
  updateLeaveStatus: (id: string, status: LeaveRequest['status']) => void;
  addNotice: (notice: Omit<NoticeItem, 'id' | 'postedAt'>) => void;
  setActiveSelfServiceEmpId: (empId: string) => void;
  addSubcontractFactory: (fac: Omit<SubcontractFactory, 'id'>) => void;
  addSubcontractWorkOrder: (wo: Omit<SubcontractWorkOrder, 'id' | 'workOrderNo'>) => void;
  recordSubcontractReturn: (id: string, returnedGoodQty: number, rejectedQty: number, materialReturnedSummary: string) => void;
  addGateVehicle: (log: Omit<GateVehicleLog, 'id' | 'entryNo' | 'status'>) => void;
  markGateVehicleExit: (id: string) => void;
  addSparePart: (part: Omit<SparePart, 'id'>) => void;
  adjustSparePartQty: (id: string, delta: number) => { ok: boolean; error?: string };
  addFactoryAsset: (asset: Omit<FactoryAsset, 'id'>) => void;
  addLCRecord: (lc: Omit<LCRecord, 'id'>) => void;
  updateLCStatus: (id: string, status: LCRecord['status']) => void;
  addFactoryDocument: (docItem: Omit<FactoryDocument, 'id' | 'docNo' | 'uploadedAt'>) => void;
  addApprovalRequest: (req: Omit<InternalApprovalRequest, 'id' | 'requestNo' | 'requestedAt' | 'status'>) => void;
  decideApprovalRequest: (id: string, decision: 'Approved' | 'Rejected', note: string, mfaVerifiedAt?: string) => void;
  updateComplianceDoc: (id: string, patch: Partial<ComplianceDocument>) => void;
  restoreBackupState: (parsed: unknown) => { ok: boolean; error?: string };
  addQualityInspection: (insp: Omit<QualityInspection, 'id' | 'inspectionNo'>) => void;
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id' | 'poNo'>) => void;
  updatePurchaseOrderStatus: (id: string, status: PurchaseOrder['status']) => void;
  addSupplier: (sup: Omit<Supplier, 'id'>) => void;
  addShipment: (shp: Omit<ShipmentRecord, 'id' | 'shipmentNo'>) => void;
  toggleShipmentDoc: (id: string, docKey: keyof ShipmentRecord['docsChecklist']) => void;
  postJournalEntry: (entry: Omit<JournalEntry, 'id' | 'voucherNo' | 'createdBy'>) => { ok: boolean; error?: string };
  reverseJournalEntry: (id: string) => void;
  addMachine: (m: Omit<MachineAsset, 'id'>) => void;
  updateMachineStatus: (id: string, status: MachineAsset['status']) => void;
  addComplianceDoc: (d: Omit<ComplianceDocument, 'id'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateCompanyConfig: (patch: Partial<CompanyConfig>) => void;
  resetDemoData: () => void;
}

const ERPContext = createContext<ERPContextValue | null>(null);

function mergeWithSeedDefaults(parsed: Partial<ERPState>): ERPState {
  const seed = createSeedERPState();
  const mergedCompany: CompanyConfig = {
    ...seed.company,
    ...parsed.company,
    logoUrl: parsed.company?.logoUrl === undefined ? ASSETS.companyLogo : parsed.company.logoUrl,
  };
  if (mergedCompany.logoText === 'DT' && parsed.company?.logoUrl === undefined) {
    mergedCompany.name = 'MIHAS Apparel Ltd.';
    mergedCompany.shortName = 'MIHAS';
    mergedCompany.tagline = 'Heritage in Every Thread';
    mergedCompany.logoText = 'MH';
  }
  const existingAccounts = Array.isArray(parsed.accounts) ? parsed.accounts : seed.accounts;
  const existingCodes = new Set(existingAccounts.map((a) => a.code));
  const mergedAccounts = [
    ...existingAccounts,
    ...seed.accounts.filter((a) => !existingCodes.has(a.code)),
  ];
  return {
    ...seed,
    ...parsed,
    company: mergedCompany,
    accounts: mergedAccounts,
    bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : seed.bankAccounts,
    bankTemplates: Array.isArray(parsed.bankTemplates) && parsed.bankTemplates.length > 0 ? parsed.bankTemplates : seed.bankTemplates,
    bankBatches: Array.isArray(parsed.bankBatches) ? parsed.bankBatches : seed.bankBatches,
    bankTransactions: Array.isArray(parsed.bankTransactions) ? parsed.bankTransactions : seed.bankTransactions,
    loans: Array.isArray(parsed.loans) ? parsed.loans : seed.loans,
    leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : seed.leaveRequests,
    notices: Array.isArray(parsed.notices) ? parsed.notices : seed.notices,
    subcontractFactories: Array.isArray(parsed.subcontractFactories) ? parsed.subcontractFactories : seed.subcontractFactories,
    subcontractWorkOrders: Array.isArray(parsed.subcontractWorkOrders) ? parsed.subcontractWorkOrders : seed.subcontractWorkOrders,
    gateVehicles: Array.isArray(parsed.gateVehicles) ? parsed.gateVehicles : seed.gateVehicles,
    spareParts: Array.isArray(parsed.spareParts) ? parsed.spareParts : seed.spareParts,
    factoryAssets: Array.isArray(parsed.factoryAssets) ? parsed.factoryAssets : seed.factoryAssets,
    lcRecords: Array.isArray(parsed.lcRecords) ? parsed.lcRecords : seed.lcRecords,
    factoryDocuments: Array.isArray(parsed.factoryDocuments) ? parsed.factoryDocuments : seed.factoryDocuments,
    approvalRequests: Array.isArray(parsed.approvalRequests) ? parsed.approvalRequests : seed.approvalRequests,
    activeSelfServiceEmpId: parsed.activeSelfServiceEmpId || seed.activeSelfServiceEmpId,
  };
}

function loadInitialState(): ERPState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ERPState>;
      if (parsed && parsed.company && Array.isArray(parsed.orders)) {
        return mergeWithSeedDefaults(parsed);
      }
    }
  } catch {
    // Fallback to fresh seed data
  }
  return createSeedERPState();
}

export function ERPProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ERPState>(loadInitialState);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dhakathread_demo_session') === '1';
    } catch {
      return false;
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [firestoreConnected, setFirestoreConnected] = useState(false);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Persist ERP state to localStorage for instant offline resilience & Demo mode
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Boot Firebase Auth & connection test
  useEffect(() => {
    testFirestoreConnection().then((ok) => setFirestoreConnected(ok));
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        ensureUserProfileInFirestore({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Factory User',
          email: fbUser.email || '',
          factoryId: 'fac-ashulia-1',
        });
      }
    });
    return unsub;
  }, []);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logAudit = useCallback(
    (action: string, module: string, details: string): AuditLogEntry => {
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }),
        actor: user?.displayName || state.currentRole,
        role: state.currentRole,
        action,
        module,
        details,
      };
      if (user && !isDemoSession) {
        appendAuditLogToFirestore({
          id: entry.id,
          factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
          actorUid: user.uid,
          action: entry.action,
          entity: entry.module,
        }).catch(() => {});
      }
      return entry;
    },
    [isDemoSession, state.activeFactoryId, state.currentRole, user]
  );

  const fmt = useCallback(
    (amount: number, fromCurrency: CurrencyCode = 'BDT', decimals = 0) => {
      const converted = convertCurrency(
        amount,
        fromCurrency,
        state.company.defaultCurrency,
        state.company.exchangeRates
      );
      return formatMoney(converted, state.company.defaultCurrency, decimals);
    },
    [state.company.defaultCurrency, state.company.exchangeRates]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setIsDemoSession(false);
      localStorage.removeItem('dhakathread_demo_session');
      setState((prev) => ({
        ...prev,
        company: { ...prev.company, dataMode: 'live' },
      }));
      notify(`Signed in as ${cred.user.displayName || cred.user.email}`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google Sign-In failed.';
      notify(msg, 'error');
    }
  }, [notify]);

  const enterDemoWorkspace = useCallback(() => {
    setIsDemoSession(true);
    try {
      localStorage.setItem('dhakathread_demo_session', '1');
    } catch {
      // ignore
    }
    setState((prev) => ({
      ...prev,
      company: { ...prev.company, dataMode: 'demo' },
    }));
    notify('Entered Demo Workspace with sample Bangladesh factory records.', 'info');
  }, [notify]);

  const logout = useCallback(async () => {
    setIsDemoSession(false);
    try {
      localStorage.removeItem('dhakathread_demo_session');
    } catch {
      // ignore
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
    setActiveModule('dashboard');
  }, []);

  const setLanguage = useCallback((language: LanguageCode) => {
    setState((prev) => ({ ...prev, company: { ...prev.company, language } }));
  }, []);

  const setDisplayCurrency = useCallback((defaultCurrency: CurrencyCode) => {
    setState((prev) => ({ ...prev, company: { ...prev.company, defaultCurrency } }));
  }, []);

  const setActiveFactory = useCallback((activeFactoryId: string) => {
    setState((prev) => ({ ...prev, activeFactoryId }));
  }, []);

  const setCurrentRole = useCallback((currentRole: UserRole) => {
    setState((prev) => ({ ...prev, currentRole }));
    notify(`Active role switched to ${currentRole}`, 'info');
  }, [notify]);

  const addBuyer = useCallback(
    (buyerInput: Omit<Buyer, 'id' | 'createdAt'>) => {
      const newBuyer: Buyer = {
        ...buyerInput,
        id: `buy-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        buyers: [newBuyer, ...prev.buyers],
        auditLogs: [logAudit('CREATED_BUYER', 'Buyers', `Added buyer ${newBuyer.companyName}`), ...prev.auditLogs].slice(0, 100),
      }));
      if (user && state.company.dataMode === 'live') {
        saveBuyerToFirestore(newBuyer, user.uid).catch(() => {});
      }
      notify(`Buyer "${newBuyer.companyName}" added.`);
    },
    [logAudit, notify, state.company.dataMode, user]
  );

  const updateBuyer = useCallback(
    (id: string, patch: Partial<Buyer>) => {
      setState((prev) => ({
        ...prev,
        buyers: prev.buyers.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        auditLogs: [logAudit('UPDATED_BUYER', 'Buyers', `Updated buyer ${id}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify('Buyer record updated.');
    },
    [logAudit, notify]
  );

  const addOrder = useCallback(
    (input: Omit<Order, 'id' | 'orderCode' | 'totalValue' | 'createdAt' | 'paidAmount' | 'shippedQty'>): Order => {
      const seq = 101 + state.orders.length;
      const newOrder: Order = {
        ...input,
        id: `ord-${Date.now()}`,
        orderCode: `ORD-2026-${seq}`,
        totalValue: Math.round(input.quantity * input.unitPrice * 100) / 100,
        paidAmount: 0,
        shippedQty: 0,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        notifications: [
          {
            id: `n-${Date.now()}`,
            title: `New Order: ${newOrder.orderCode}`,
            message: `${newOrder.buyerName} · ${newOrder.quantity.toLocaleString()} pcs (${newOrder.styleNumber})`,
            severity: 'info',
            category: 'Orders',
            date: newOrder.createdAt,
            read: false,
            targetModule: 'orders',
          },
          ...prev.notifications,
        ],
        auditLogs: [logAudit('CREATED_ORDER', 'Orders', `Created ${newOrder.orderCode} (${newOrder.styleNumber})`), ...prev.auditLogs].slice(0, 100),
      }));
      if (user && state.company.dataMode === 'live') {
        saveOrderToFirestore(newOrder, user.uid).catch(() => {});
      }
      notify(`Order ${newOrder.orderCode} created successfully.`);
      return newOrder;
    },
    [logAudit, notify, state.company.dataMode, state.orders.length, user]
  );

  const updateOrderStatus = useCallback(
    (id: string, status: OrderStatus) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === id ? { ...o, status } : o)),
        auditLogs: [logAudit('UPDATED_ORDER_STATUS', 'Orders', `Order ${id} → ${status}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Order status updated to ${status}.`);
    },
    [logAudit, notify]
  );

  const toggleOrderApproval = useCallback(
    (id: string, key: 'sampleApproved' | 'fabricApproved' | 'accessoriesApproved') => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === id
            ? { ...o, approvals: { ...o.approvals, [key]: !o.approvals[key] } }
            : o
        ),
      }));
    },
    []
  );

  const toggleOrderTna = useCallback((orderId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              tnaTasks: o.tnaTasks.map((task) =>
                task.id === taskId ? { ...task, completed: !task.completed } : task
              ),
            }
          : o
      ),
    }));
  }, []);

  const addProductionEntry = useCallback(
    (entryInput: Omit<ProductionEntry, 'id' | 'createdBy'>): { ok: boolean; error?: string } => {
      const dup = state.productionEntries.find(
        (e) =>
          e.orderId === entryInput.orderId &&
          e.department === entryInput.department &&
          e.lineName.toLowerCase() === entryInput.lineName.toLowerCase() &&
          e.date === entryInput.date &&
          e.shift === entryInput.shift &&
          e.color === entryInput.color &&
          e.size === entryInput.size
      );
      if (dup) {
        return {
          ok: false,
          error: 'Duplicate entry detected for the same Order, Department, Line, Shift, Color, Size, and Date.',
        };
      }
      const order = state.orders.find((o) => o.id === entryInput.orderId);
      if (order) {
        const existingDeptGood = state.productionEntries
          .filter((e) => e.orderId === entryInput.orderId && e.department === entryInput.department)
          .reduce((s, e) => s + e.goodQty, 0);
        if (existingDeptGood + entryInput.goodQty > order.quantity * 1.05) {
          return {
            ok: false,
            error: `Cumulative ${entryInput.department} good qty exceeds order qty (${order.quantity.toLocaleString()} pcs + 5% tolerance).`,
          };
        }
      }
      const newEntry: ProductionEntry = {
        ...entryInput,
        id: `prd-${Date.now()}`,
        createdBy: user?.displayName || state.currentRole,
      };
      setState((prev) => ({
        ...prev,
        productionEntries: [newEntry, ...prev.productionEntries],
        auditLogs: [logAudit('LOGGED_PRODUCTION', 'Production', `${newEntry.department} ${newEntry.goodQty} good pcs on ${newEntry.orderCode}`), ...prev.auditLogs].slice(0, 100),
      }));
      if (user && state.company.dataMode === 'live') {
        saveProductionEntryToFirestore(newEntry, user.uid).catch(() => {});
      }
      notify(`Logged ${newEntry.goodQty.toLocaleString()} good pcs (${newEntry.department}).`);
      return { ok: true };
    },
    [logAudit, notify, state.company.dataMode, state.currentRole, state.orders, state.productionEntries, user]
  );

  const addInventoryItem = useCallback(
    (itemInput: Omit<InventoryItem, 'id'>) => {
      const newItem: InventoryItem = { ...itemInput, id: `inv-${Date.now()}` };
      const openingTx = {
        id: `stx-${Date.now()}`,
        factoryId: newItem.factoryId,
        itemId: newItem.id,
        itemName: newItem.name,
        txType: 'OPENING' as StockTxType,
        quantity: newItem.availableQty,
        unitPrice: newItem.unitPrice,
        balanceBefore: 0,
        balanceAfter: newItem.availableQty,
        reference: `OPEN-${newItem.itemCode}`,
        note: 'Initial opening stock balance',
        date: new Date().toISOString().slice(0, 10),
        createdBy: user?.displayName || state.currentRole,
      };
      setState((prev) => ({
        ...prev,
        inventoryItems: [newItem, ...prev.inventoryItems],
        stockTransactions: [openingTx, ...prev.stockTransactions],
        auditLogs: [logAudit('ADDED_INVENTORY_ITEM', 'Inventory', `Added ${newItem.name}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Inventory item "${newItem.name}" registered.`);
    },
    [logAudit, notify, state.currentRole, user?.displayName]
  );

  const recordStockTransaction = useCallback(
    (params: {
      itemId: string;
      txType: StockTxType;
      quantity: number;
      reference: string;
      orderCode?: string;
      note: string;
    }): { ok: boolean; error?: string } => {
      const item = state.inventoryItems.find((i) => i.id === params.itemId);
      if (!item) return { ok: false, error: 'Inventory item not found.' };
      const check = computeNewStockBalance(item.availableQty, params.txType, params.quantity);
      if (!check.valid) return { ok: false, error: check.error };

      const tx = {
        id: `stx-${Date.now()}`,
        factoryId: item.factoryId,
        itemId: item.id,
        itemName: item.name,
        txType: params.txType,
        quantity: params.quantity,
        unitPrice: item.unitPrice,
        balanceBefore: item.availableQty,
        balanceAfter: check.balanceAfter,
        reference: params.reference || `${params.txType}-${Date.now().toString().slice(-4)}`,
        orderCode: params.orderCode,
        note: params.note,
        date: new Date().toISOString().slice(0, 10),
        createdBy: user?.displayName || state.currentRole,
      };

      setState((prev) => ({
        ...prev,
        inventoryItems: prev.inventoryItems.map((it) =>
          it.id === item.id ? { ...it, availableQty: check.balanceAfter } : it
        ),
        stockTransactions: [tx, ...prev.stockTransactions],
        auditLogs: [
          logAudit(`STOCK_${params.txType}`, 'Inventory', `${params.quantity} ${item.unit} on ${item.name} (bal: ${check.balanceAfter})`),
          ...prev.auditLogs,
        ].slice(0, 100),
      }));
      notify(`Stock ${params.txType} recorded. New balance: ${check.balanceAfter.toLocaleString()} ${item.unit}.`);
      return { ok: true };
    },
    [logAudit, notify, state.currentRole, state.inventoryItems, user?.displayName]
  );

  const saveCostingSheet = useCallback(
    (sheet: Omit<CostingSheet, 'id' | 'date'>) => {
      const newSheet: CostingSheet = {
        ...sheet,
        id: `cst-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        costingSheets: [newSheet, ...prev.costingSheets],
        auditLogs: [logAudit('SAVED_COSTING', 'Costing', `Saved ${sheet.stage} costing for ${sheet.styleNumber}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Costing sheet for ${sheet.styleNumber} saved.`);
    },
    [logAudit, notify]
  );

  const saveFabricBooking = useCallback(
    (booking: Omit<FabricBooking, 'id' | 'bookingNo' | 'date'>) => {
      const newBooking: FabricBooking = {
        ...booking,
        id: `fbk-${Date.now()}`,
        bookingNo: `FBK-2026-${String(50 + state.fabricBookings.length).padStart(3, '0')}`,
        date: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        fabricBookings: [newBooking, ...prev.fabricBookings],
        auditLogs: [logAudit('SAVED_FABRIC_BOOKING', 'Fabric Booking', `Created ${newBooking.bookingNo} for ${newBooking.styleNumber}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Fabric booking ${newBooking.bookingNo} saved.`);
    },
    [logAudit, notify, state.fabricBookings.length]
  );

  const addEmployee = useCallback(
    (emp: Omit<Employee, 'id'>) => {
      const newEmp: Employee = { ...emp, id: `emp-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        employees: [newEmp, ...prev.employees],
        auditLogs: [logAudit('ADDED_EMPLOYEE', 'HR', `Registered ${newEmp.name} (${newEmp.empCode})`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Employee ${newEmp.name} registered.`);
    },
    [logAudit, notify]
  );

  const markAttendance = useCallback(
    (rec: Omit<AttendanceRecord, 'id'>) => {
      setState((prev) => {
        const filtered = prev.attendance.filter(
          (a) => !(a.employeeId === rec.employeeId && a.date === rec.date)
        );
        return {
          ...prev,
          attendance: [{ ...rec, id: `att-${Date.now()}` }, ...filtered],
        };
      });
      notify(`Attendance saved for ${rec.employeeName} (${rec.status}).`);
    },
    [notify]
  );

  const generatePayrollForEmployee = useCallback(
    (rec: Omit<PayrollRecord, 'id'>) => {
      const newRec: PayrollRecord = {
        ...rec,
        id: `pay-${Date.now()}`,
        workflowStage: rec.workflowStage || 'HR Preparation',
        preparedBy: user?.displayName || state.currentRole,
        locked: false,
        accountingPosted: false,
      };
      setState((prev) => ({
        ...prev,
        payroll: [newRec, ...prev.payroll],
        auditLogs: [logAudit('GENERATED_PAYROLL', 'Payroll', `${rec.employeeName} (${rec.month}) net ৳${rec.netPayable}`), ...prev.auditLogs].slice(0, 150),
      }));
      if (user && !isDemoSession) {
        saveFactoryDocToFirestore('payroll', newRec.id, newRec.factoryId, user.uid, {
          month: newRec.month,
          employeeId: newRec.employeeId,
          netPayable: newRec.netPayable,
          status: newRec.status,
          workflowStage: newRec.workflowStage,
          locked: false,
        }).catch(() => {});
      }
      notify(`Payroll sheet entry generated for ${rec.employeeName}.`);
    },
    [isDemoSession, logAudit, notify, state.currentRole, user]
  );

  const updatePayrollStatus = useCallback(
    (id: string, status: PayrollRecord['status']) => {
      const target = state.payroll.find((p) => p.id === id);
      if (!target) return;
      if (target.locked) {
        notify('This payroll record is locked and cannot be edited.', 'error');
        return;
      }
      if (status === 'Paid' && !target.bankRef) {
        notify('Cannot mark salary as Paid without verified bank payment confirmation.', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        payroll: prev.payroll.map((p) => (p.id === id ? { ...p, status } : p)),
        auditLogs: [logAudit('UPDATED_PAYROLL_STATUS', 'Payroll', `${target.employeeName} (${target.month}) → ${status}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Payroll status updated to ${status}.`);
    },
    [logAudit, notify, state.payroll]
  );

  const advancePayrollStage = useCallback(
    (id: string, targetStage: PayrollWorkflowStage, mfaVerifiedAt?: string): { ok: boolean; error?: string } => {
      const rec = state.payroll.find((p) => p.id === id);
      if (!rec) return { ok: false, error: 'Payroll record not found.' };
      if (rec.locked && targetStage !== 'Payroll Reconciliation') {
        return { ok: false, error: 'Locked payroll cannot be modified.' };
      }
      const currentStage = rec.workflowStage || 'HR Preparation';
      const check = canAdvancePayrollStage({
        currentStage,
        targetStage,
        role: state.currentRole,
        amountBdt: rec.netPayable,
        hrLimitBdt: state.company.hrVerifyLimitBdt,
        accountsLimitBdt: state.company.accountsVerifyLimitBdt,
        ownerLimitBdt: state.company.ownerApprovalLimitBdt,
      });
      if (!check.allowed) {
        return { ok: false, error: check.reason };
      }
      if (check.requiresMfa && state.company.mfaRequiredForApprovals !== false && !mfaVerifiedAt) {
        return { ok: false, error: 'MFA verification is required for this approval step.' };
      }
      if (targetStage === 'Bank Confirmation' && rec.status !== 'Paid') {
        return { ok: false, error: 'Use Bulk Bank Salary Payment → Import Bank Confirmation to mark as Paid with a Bank Tx ID.' };
      }
      const actor = user?.displayName || state.currentRole;
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      setState((prev) => ({
        ...prev,
        payroll: prev.payroll.map((p) => {
          if (p.id !== id) return p;
          const nextStatus: PayrollRecord['status'] =
            targetStage === 'Owner Approval' || targetStage === 'Bank Payment Authorization'
              ? p.status === 'Paid' ? 'Paid' : 'Approved'
              : p.status;
          return {
            ...p,
            workflowStage: targetStage,
            status: nextStatus,
            hrVerifiedBy: targetStage === 'HR Verification' ? actor : p.hrVerifiedBy,
            accountsVerifiedBy: targetStage === 'Accounts Verification' ? actor : p.accountsVerifiedBy,
            ownerApprovedBy: targetStage === 'Owner Approval' ? actor : p.ownerApprovedBy,
            bankAuthorizedBy: targetStage === 'Bank Payment Authorization' ? actor : p.bankAuthorizedBy,
            reconciledAt: targetStage === 'Payroll Reconciliation' ? now : p.reconciledAt,
            locked: targetStage === 'Payroll Reconciliation' ? true : p.locked,
            mfaVerifiedAt: mfaVerifiedAt || p.mfaVerifiedAt,
          };
        }),
        auditLogs: [logAudit('ADVANCED_PAYROLL_STAGE', 'Payroll', `${rec.employeeName} (${rec.month}): ${currentStage} → ${targetStage}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`${rec.employeeName} moved to "${targetStage}".`);
      return { ok: true };
    },
    [logAudit, notify, state.company.accountsVerifyLimitBdt, state.company.hrVerifyLimitBdt, state.company.mfaRequiredForApprovals, state.company.ownerApprovalLimitBdt, state.currentRole, state.payroll, user?.displayName]
  );

  const togglePayrollLock = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      if (!['Super Admin', 'Factory Owner', 'Accounts Manager'].includes(state.currentRole)) {
        return { ok: false, error: 'Only Owner, Super Admin, or Accounts Manager can lock/unlock payroll.' };
      }
      const rec = state.payroll.find((p) => p.id === id);
      if (!rec) return { ok: false, error: 'Payroll record not found.' };
      const nextLock = !rec.locked;
      setState((prev) => ({
        ...prev,
        payroll: prev.payroll.map((p) => (p.id === id ? { ...p, locked: nextLock } : p)),
        auditLogs: [logAudit(nextLock ? 'LOCKED_PAYROLL' : 'UNLOCKED_PAYROLL', 'Payroll', `${rec.employeeName} (${rec.month})`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Payroll for ${rec.employeeName} ${nextLock ? 'locked' : 'unlocked'}.`, 'info');
      return { ok: true };
    },
    [logAudit, notify, state.currentRole, state.payroll]
  );

  const postPayrollToAccounting = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const rec = state.payroll.find((p) => p.id === id);
      if (!rec) return { ok: false, error: 'Payroll record not found.' };
      if (rec.accountingPosted) {
        return { ok: false, error: `Duplicate posting blocked. Already posted under ${rec.accountingVoucherNo || 'existing voucher'}.` };
      }
      if (rec.status !== 'Approved' && rec.status !== 'Paid') {
        return { ok: false, error: 'Only Owner-Approved or Paid payroll records can be posted to Accounting.' };
      }
      const salExp = state.accounts.find((a) => a.code === '5020');
      const salPay = state.accounts.find((a) => a.code === '2020');
      const loanRec = state.accounts.find((a) => a.code === '1210');
      const advSal = state.accounts.find((a) => a.code === '1220');
      if (!salExp || !salPay || !loanRec || !advSal) {
        return { ok: false, error: 'Required payroll ledger accounts (5020, 2020, 1210, 1220) are missing.' };
      }
      const totalBonus = rec.bonus ?? ((rec.festivalBonus || 0) + (rec.attendanceBonus || 0));
      const lines = buildPayrollAccrualJournal({
        grossSalaryPlusOtBonus: rec.grossSalary + rec.overtimeAmount + totalBonus,
        absentDeduction: rec.absentDeduction || 0,
        loanDeduction: rec.loanDeduction || 0,
        advanceDeduction: rec.advanceDeduction || 0,
        otherDeduction: rec.otherDeduction || 0,
        salaryExpenseAccountId: salExp.id,
        salaryExpenseAccountName: salExp.name,
        salaryPayableAccountId: salPay.id,
        salaryPayableAccountName: salPay.name,
        loanReceivableAccountId: loanRec.id,
        loanReceivableAccountName: loanRec.name,
        advanceSalaryAccountId: advSal.id,
        advanceSalaryAccountName: advSal.name,
      });
      const totalDebit = Math.round(lines.reduce((s, l) => s + l.debit, 0) * 100) / 100;
      const totalCredit = Math.round(lines.reduce((s, l) => s + l.credit, 0) * 100) / 100;
      if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
        return { ok: false, error: 'Generated payroll journal is not balanced.' };
      }
      const voucherNo = `JV-PAY-${rec.month.replace('-', '')}-${String(state.journalEntries.length + 1).padStart(3, '0')}`;
      const newJournal: JournalEntry = {
        id: `jrn-pay-${Date.now()}`,
        factoryId: rec.factoryId,
        voucherNo,
        date: new Date().toISOString().slice(0, 10),
        narration: `Payroll accrual for ${rec.employeeName} (${rec.empCode}) — ${rec.month} [${rec.department}]`,
        reference: `PAY-${rec.id}`,
        orderCode: rec.orderCode,
        lines,
        totalDebit,
        totalCredit,
        status: 'Posted',
        createdBy: user?.displayName || state.currentRole,
      };
      setState((prev) => ({
        ...prev,
        payroll: prev.payroll.map((p) =>
          p.id === id ? { ...p, accountingPosted: true, accountingVoucherNo: voucherNo } : p
        ),
        journalEntries: [newJournal, ...prev.journalEntries],
        accounts: prev.accounts.map((acc) => {
          const accLines = newJournal.lines.filter((l) => l.accountId === acc.id);
          if (!accLines.length) return acc;
          const d = accLines.reduce((s, l) => s + l.debit, 0);
          const c = accLines.reduce((s, l) => s + l.credit, 0);
          const delta = acc.type === 'Asset' || acc.type === 'Expense' ? d - c : c - d;
          return { ...acc, balance: Math.round((acc.balance + delta) * 100) / 100 };
        }),
        auditLogs: [logAudit('POSTED_PAYROLL_JOURNAL', 'Accounts', `Accrual ${voucherNo} for ${rec.employeeName} (৳${totalDebit.toLocaleString()})`), ...prev.auditLogs].slice(0, 150),
      }));
      if (user && !isDemoSession) {
        saveJournalEntryToFirestore(newJournal, user.uid).catch(() => {});
      }
      notify(`Payroll posted to ledger under ${voucherNo}.`);
      return { ok: true };
    },
    [isDemoSession, logAudit, notify, state.accounts, state.currentRole, state.journalEntries.length, state.payroll, user]
  );

  const upsertBankAccount = useCallback(
    (acc: Omit<EmployeeBankAccount, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = new Date().toISOString().slice(0, 10);
      const id = acc.id || `bnk-${Date.now()}`;
      const record: EmployeeBankAccount = { ...acc, id, updatedAt: today };
      setState((prev) => {
        const exists = prev.bankAccounts.some((b) => b.id === id);
        return {
          ...prev,
          bankAccounts: exists
            ? prev.bankAccounts.map((b) => (b.id === id ? record : b))
            : [record, ...prev.bankAccounts],
          auditLogs: [logAudit(exists ? 'UPDATED_BANK_ACCOUNT' : 'ADDED_BANK_ACCOUNT', 'Banking', `${record.empCode} (${record.bankName})`), ...prev.auditLogs].slice(0, 150),
        };
      });
      if (user && !isDemoSession) {
        saveFactoryDocToFirestore('employee_bank_accounts', id, record.factoryId, user.uid, {
          employeeId: record.employeeId,
          bankName: record.bankName,
          verificationStatus: record.verificationStatus,
        }).catch(() => {});
      }
      notify(`Bank account saved for ${record.employeeName}.`);
    },
    [isDemoSession, logAudit, notify, user]
  );

  const verifyBankAccount = useCallback(
    (id: string, status: EmployeeBankAccount['verificationStatus']) => {
      if (!['Super Admin', 'Factory Owner', 'Accounts Manager', 'HR Manager'].includes(state.currentRole)) {
        notify('Only HR, Accounts, Owner, or Admin can verify bank accounts.', 'error');
        return;
      }
      const actor = user?.displayName || state.currentRole;
      const now = new Date().toISOString().slice(0, 10);
      setState((prev) => ({
        ...prev,
        bankAccounts: prev.bankAccounts.map((b) =>
          b.id === id
            ? { ...b, verificationStatus: status, verifiedBy: actor, verifiedAt: now, updatedAt: now }
            : b
        ),
        auditLogs: [logAudit('VERIFIED_BANK_ACCOUNT', 'Banking', `Bank account ${id} → ${status}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Bank account marked ${status}.`);
    },
    [logAudit, notify, state.currentRole, user?.displayName]
  );

  const addBankTemplate = useCallback(
    (tpl: Omit<BankTemplate, 'id'>) => {
      const next: BankTemplate = { ...tpl, id: `tpl-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        bankTemplates: [...prev.bankTemplates, next],
        auditLogs: [logAudit('ADDED_BANK_TEMPLATE', 'Banking', `Template for ${next.bankName} (${next.format})`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Bank upload template "${next.bankName}" saved.`);
    },
    [logAudit, notify]
  );

  const createBankSalaryBatch = useCallback(
    (params: {
      month: string;
      departmentFilter: string;
      bankName: string;
      templateId: string;
      payrollIds: string[];
    }): { ok: boolean; error?: string; batch?: BankSalaryBatch; skippedDuplicates?: number } => {
      const eligible = state.payroll.filter((p) => params.payrollIds.includes(p.id));
      if (eligible.length === 0) {
        return { ok: false, error: 'Select at least one approved payroll record to create a batch.' };
      }
      const batchId = `bat-${Date.now()}`;
      const batchNo = `BSB-${params.month.replace('-', '')}-${String(state.bankBatches.length + 1).padStart(3, '0')}`;
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const actor = user?.displayName || state.currentRole;
      let skippedDuplicates = 0;
      const newTxs: BankPaymentTransaction[] = [];

      eligible.forEach((rec, idx) => {
        const key = buildPaymentIdempotencyKey(rec.employeeId, rec.month);
        if (isDuplicateActivePayment(state.bankTransactions, key)) {
          skippedDuplicates += 1;
          return;
        }
        const acct = state.bankAccounts.find((b) => b.employeeId === rec.employeeId);
        newTxs.push({
          id: `btx-${Date.now()}-${idx}`,
          batchId,
          batchNo,
          factoryId: rec.factoryId,
          payrollId: rec.id,
          month: rec.month,
          employeeId: rec.employeeId,
          empCode: rec.empCode,
          employeeName: rec.employeeName,
          department: rec.department,
          bankName: acct?.bankName || params.bankName,
          accountNumber: acct?.accountNumber || 'PENDING-SETUP',
          routingNumber: acct?.routingNumber || '000000000',
          amount: rec.netPayable,
          paymentRef: `${batchNo}-${String(idx + 1).padStart(3, '0')}`,
          status: 'Queued',
          retryCount: 0,
          idempotencyKey: key,
          auditTrail: [{ timestamp: now, actor, note: 'Queued inside bank payment batch (not yet paid)' }],
        });
      });

      if (newTxs.length === 0) {
        return {
          ok: false,
          error: `All ${skippedDuplicates} selected payroll records already have active or paid bank transactions (duplicate payment prevented).`,
          skippedDuplicates,
        };
      }

      const batch: BankSalaryBatch = {
        id: batchId,
        batchNo,
        factoryId: state.activeFactoryId === 'all' ? 'fac-ashulia-1' : state.activeFactoryId,
        month: params.month,
        departmentFilter: params.departmentFilter,
        bankName: params.bankName,
        templateId: params.templateId,
        totalEmployees: newTxs.length,
        totalAmount: Math.round(newTxs.reduce((s, t) => s + t.amount, 0) * 100) / 100,
        paidCount: 0,
        pendingCount: newTxs.length,
        failedCount: 0,
        status: 'Draft',
        createdBy: actor,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        bankBatches: [batch, ...prev.bankBatches],
        bankTransactions: [...newTxs, ...prev.bankTransactions],
        auditLogs: [logAudit('CREATED_BANK_BATCH', 'Bank Payroll', `${batchNo}: ${newTxs.length} tx (৳${batch.totalAmount.toLocaleString()})`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Batch ${batchNo} created with ${newTxs.length} transactions${skippedDuplicates ? ` (${skippedDuplicates} duplicate skipped)` : ''}.`);
      return { ok: true, batch, skippedDuplicates };
    },
    [logAudit, notify, state.activeFactoryId, state.bankAccounts, state.bankBatches.length, state.bankTransactions, state.currentRole, state.payroll, user?.displayName]
  );

  const authorizeBankBatch = useCallback(
    (batchId: string, mfaVerifiedAt?: string): { ok: boolean; error?: string } => {
      if (!['Super Admin', 'Factory Owner', 'Accounts Manager'].includes(state.currentRole)) {
        return { ok: false, error: 'Only Owner, Super Admin, or Accounts Manager can authorize bank payment batches.' };
      }
      if (state.company.mfaRequiredForApprovals !== false && !mfaVerifiedAt) {
        return { ok: false, error: 'MFA verification required before authorizing disbursement.' };
      }
      const actor = user?.displayName || state.currentRole;
      setState((prev) => ({
        ...prev,
        bankBatches: prev.bankBatches.map((b) =>
          b.id === batchId ? { ...b, status: 'Authorized', authorizedBy: actor, mfaVerifiedAt } : b
        ),
        auditLogs: [logAudit('AUTHORIZED_BANK_BATCH', 'Bank Payroll', `Authorized batch ${batchId} with MFA`), ...prev.auditLogs].slice(0, 150),
      }));
      notify('Bank payment batch authorized. You may now export the bank file (export does NOT mark Paid).');
      return { ok: true };
    },
    [logAudit, notify, state.company.mfaRequiredForApprovals, state.currentRole, user?.displayName]
  );

  const markBankBatchExported = useCallback(
    (batchId: string) => {
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const actor = user?.displayName || state.currentRole;
      // CRITICAL: Exporting a payment file NEVER marks salaries as Paid.
      setState((prev) => ({
        ...prev,
        bankBatches: prev.bankBatches.map((b) =>
          b.id === batchId && (b.status === 'Authorized' || b.status === 'Draft')
            ? { ...b, status: 'Exported', exportedAt: now }
            : b
        ),
        bankTransactions: prev.bankTransactions.map((tx) =>
          tx.batchId === batchId && tx.status === 'Queued'
            ? {
                ...tx,
                status: 'File Exported',
                exportedAt: now,
                auditTrail: [
                  ...tx.auditTrail,
                  { timestamp: now, actor, note: 'Bank upload file exported — awaiting bank payment confirmation (NOT Paid)' },
                ],
              }
            : tx
        ),
        auditLogs: [logAudit('EXPORTED_BANK_FILE', 'Bank Payroll', `Exported file for batch ${batchId} — status kept pending confirmation`), ...prev.auditLogs].slice(0, 150),
      }));
      notify('Bank file exported. Salaries remain PENDING until verified bank confirmation is imported.', 'info');
    },
    [logAudit, notify, state.currentRole, user?.displayName]
  );

  const importBankConfirmations = useCallback(
    (batchId: string, confirmations: BankConfirmationInput[]) => {
      const batchTxs = state.bankTransactions.filter((t) => t.batchId === batchId);
      if (batchTxs.length === 0) {
        return { ok: false, paid: 0, failed: 0, ignored: [], error: 'Batch transactions not found.' };
      }
      const res = reconcileBankConfirmations(batchTxs, confirmations);
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const actor = user?.displayName || state.currentRole;

      const newlyPaidTxs = batchTxs.filter((t) => res.matchedPaidIds.includes(t.id));
      const paidTotal = Math.round(newlyPaidTxs.reduce((s, t) => s + t.amount, 0) * 100) / 100;
      const salPay = state.accounts.find((a) => a.code === '2020');
      const bankAcc = state.accounts.find((a) => a.code === '1020');

      const paymentJournal: JournalEntry | null =
        paidTotal > 0 && salPay && bankAcc
          ? {
              id: `jrn-bpay-${Date.now()}`,
              factoryId: batchTxs[0].factoryId,
              voucherNo: `JV-BPAY-${String(state.journalEntries.length + 1).padStart(4, '0')}`,
              date: new Date().toISOString().slice(0, 10),
              narration: `Confirmed bulk bank salary disbursement for ${batchTxs[0].batchNo} (${newlyPaidTxs.length} employees)`,
              reference: batchTxs[0].batchNo,
              lines: [
                { accountId: salPay.id, accountName: salPay.name, debit: paidTotal, credit: 0, memo: 'Clear salary payable' },
                { accountId: bankAcc.id, accountName: bankAcc.name, debit: 0, credit: paidTotal, memo: 'Bank confirmation outflow' },
              ],
              totalDebit: paidTotal,
              totalCredit: paidTotal,
              status: 'Posted',
              createdBy: actor,
            }
          : null;

      setState((prev) => {
        const updatedTxs = prev.bankTransactions.map((tx) => {
          const update = res.confirmedMap[tx.id];
          if (!update) return tx;
          return {
            ...tx,
            status: update.status,
            bankTransactionId: update.bankTransactionId || tx.bankTransactionId,
            failureReason: update.failureReason,
            confirmedAt: now,
            reconciledBy: actor,
            auditTrail: [
              ...tx.auditTrail,
              {
                timestamp: now,
                actor,
                note:
                  update.status === 'Paid'
                    ? `Confirmed PAID by bank (Tx ID: ${update.bankTransactionId})`
                    : `Bank reported FAILED: ${update.failureReason}`,
              },
            ],
          };
        });

        const updatedBatchTxs = updatedTxs.filter((t) => t.batchId === batchId);
        const paidCount = updatedBatchTxs.filter((t) => t.status === 'Paid').length;
        const failedCount = updatedBatchTxs.filter((t) => t.status === 'Failed').length;
        const pendingCount = updatedBatchTxs.length - paidCount - failedCount;
        const batchStatus: BankSalaryBatch['status'] =
          pendingCount === 0 && failedCount === 0
            ? 'Reconciled'
            : paidCount > 0 || failedCount > 0
            ? 'Partially Confirmed'
            : 'Exported';

        const updatedPayroll = prev.payroll.map((p) => {
          const matchedTx = updatedBatchTxs.find((t) => t.payrollId === p.id);
          if (!matchedTx || !res.confirmedMap[matchedTx.id]) return p;
          const upd = res.confirmedMap[matchedTx.id];
          if (upd.status === 'Paid') {
            return {
              ...p,
              status: 'Paid' as const,
              workflowStage: 'Payroll Reconciliation' as PayrollWorkflowStage,
              locked: true,
              bankRef: upd.bankTransactionId,
              paidAt: now,
              reconciledAt: now,
              paymentVoucherNo: paymentJournal?.voucherNo || p.paymentVoucherNo,
            };
          }
          return { ...p, status: 'Failed' as const };
        });

        return {
          ...prev,
          bankTransactions: updatedTxs,
          bankBatches: prev.bankBatches.map((b) =>
            b.id === batchId
              ? {
                  ...b,
                  paidCount,
                  failedCount,
                  pendingCount,
                  status: batchStatus,
                  reconciledAt: batchStatus === 'Reconciled' ? now : b.reconciledAt,
                }
              : b
          ),
          payroll: updatedPayroll,
          journalEntries: paymentJournal ? [paymentJournal, ...prev.journalEntries] : prev.journalEntries,
          accounts: paymentJournal
            ? prev.accounts.map((acc) => {
                const accLines = paymentJournal.lines.filter((l) => l.accountId === acc.id);
                if (!accLines.length) return acc;
                const d = accLines.reduce((s, l) => s + l.debit, 0);
                const c = accLines.reduce((s, l) => s + l.credit, 0);
                const delta = acc.type === 'Asset' || acc.type === 'Expense' ? d - c : c - d;
                return { ...acc, balance: Math.round((acc.balance + delta) * 100) / 100 };
              })
            : prev.accounts,
          auditLogs: [
            logAudit(
              'RECONCILED_BANK_BATCH',
              'Bank Payroll',
              `Confirmed ${res.matchedPaidIds.length} Paid, ${res.matchedFailedIds.length} Failed, ${res.ignoredRows.length} ignored`
            ),
            ...prev.auditLogs,
          ].slice(0, 150),
        };
      });

      if (paymentJournal && user && !isDemoSession) {
        saveJournalEntryToFirestore(paymentJournal, user.uid).catch(() => {});
      }

      notify(
        `Bank reconciliation complete: ${res.matchedPaidIds.length} Paid, ${res.matchedFailedIds.length} Failed${res.ignoredRows.length ? `, ${res.ignoredRows.length} ignored` : ''}.`,
        res.matchedFailedIds.length > 0 ? 'info' : 'success'
      );
      return { ok: true, paid: res.matchedPaidIds.length, failed: res.matchedFailedIds.length, ignored: res.ignoredRows };
    },
    [isDemoSession, logAudit, notify, state.accounts, state.bankTransactions, state.currentRole, state.journalEntries.length, user]
  );

  const retryFailedBankTransactions = useCallback(
    (batchId: string): { ok: boolean; retried: number; error?: string } => {
      const failedTxs = state.bankTransactions.filter((t) => t.batchId === batchId && t.status === 'Failed');
      if (failedTxs.length === 0) {
        return { ok: false, retried: 0, error: 'No failed transactions found in this batch. Paid transactions are never retried.' };
      }
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const actor = user?.displayName || state.currentRole;
      setState((prev) => ({
        ...prev,
        bankTransactions: prev.bankTransactions.map((tx) =>
          tx.batchId === batchId && tx.status === 'Failed'
            ? {
                ...tx,
                status: 'Queued',
                retryCount: tx.retryCount + 1,
                failureReason: undefined,
                paymentRef: `${tx.paymentRef.split('-R')[0]}-R${tx.retryCount + 1}`,
                auditTrail: [
                  ...tx.auditTrail,
                  { timestamp: now, actor, note: `Re-queued failed transaction only (retry #${tx.retryCount + 1})` },
                ],
              }
            : tx
        ),
        bankBatches: prev.bankBatches.map((b) =>
          b.id === batchId
            ? { ...b, failedCount: 0, pendingCount: b.pendingCount + failedTxs.length, status: 'Authorized' }
            : b
        ),
        auditLogs: [logAudit('RETRIED_FAILED_BANK_TX', 'Bank Payroll', `Re-queued ${failedTxs.length} failed transaction(s) in batch ${batchId}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Re-queued ${failedTxs.length} failed transaction(s) for retry. Paid salaries untouched.`);
      return { ok: true, retried: failedTxs.length };
    },
    [logAudit, notify, state.bankTransactions, state.currentRole, user?.displayName]
  );

  const addLoan = useCallback(
    (loan: Omit<EmployeeLoan, 'id'>) => {
      const next: EmployeeLoan = { ...loan, id: `ln-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        loans: [next, ...prev.loans],
        auditLogs: [logAudit('ADDED_EMPLOYEE_LOAN', 'HR', `${next.type} ৳${next.principalAmount.toLocaleString()} to ${next.employeeName}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`${next.type} recorded for ${next.employeeName}.`);
    },
    [logAudit, notify]
  );

  const addLeaveRequest = useCallback(
    (req: Omit<LeaveRequest, 'id' | 'appliedAt' | 'status'>) => {
      const next: LeaveRequest = {
        ...req,
        id: `lv-${Date.now()}`,
        status: 'Pending',
        appliedAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        leaveRequests: [next, ...prev.leaveRequests],
        auditLogs: [logAudit('SUBMITTED_LEAVE', 'Employee Portal', `${next.employeeName}: ${next.leaveType} (${next.days}d)`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Leave request submitted for ${next.employeeName}.`);
    },
    [logAudit, notify]
  );

  const updateLeaveStatus = useCallback(
    (id: string, status: LeaveRequest['status']) => {
      setState((prev) => ({
        ...prev,
        leaveRequests: prev.leaveRequests.map((l) => (l.id === id ? { ...l, status } : l)),
        auditLogs: [logAudit('DECIDED_LEAVE', 'HR', `Leave ${id} → ${status}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Leave request marked ${status}.`);
    },
    [logAudit, notify]
  );

  const addNotice = useCallback(
    (notice: Omit<NoticeItem, 'id' | 'postedAt'>) => {
      const next: NoticeItem = { ...notice, id: `ntc-${Date.now()}`, postedAt: new Date().toISOString().slice(0, 10) };
      setState((prev) => ({ ...prev, notices: [next, ...prev.notices] }));
      notify('Notice published to Employee Self-Service Portal.');
    },
    [notify]
  );

  const setActiveSelfServiceEmpId = useCallback((activeSelfServiceEmpId: string) => {
    setState((prev) => ({ ...prev, activeSelfServiceEmpId }));
  }, []);

  const addSubcontractFactory = useCallback(
    (fac: Omit<SubcontractFactory, 'id'>) => {
      const next: SubcontractFactory = { ...fac, id: `subf-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        subcontractFactories: [next, ...prev.subcontractFactories],
        auditLogs: [logAudit('ADDED_SUBCONTRACTOR', 'Factory Ops', `Added ${next.name}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Subcontract factory "${next.name}" added.`);
    },
    [logAudit, notify]
  );

  const addSubcontractWorkOrder = useCallback(
    (wo: Omit<SubcontractWorkOrder, 'id' | 'workOrderNo'>) => {
      const next: SubcontractWorkOrder = {
        ...wo,
        id: `swo-${Date.now()}`,
        workOrderNo: `SWO-2026-${String(40 + state.subcontractWorkOrders.length).padStart(3, '0')}`,
      };
      setState((prev) => ({
        ...prev,
        subcontractWorkOrders: [next, ...prev.subcontractWorkOrders],
        auditLogs: [logAudit('CREATED_SUBCONTRACT_WO', 'Factory Ops', `${next.workOrderNo} (${next.process})`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Subcontract work order ${next.workOrderNo} created.`);
    },
    [logAudit, notify, state.subcontractWorkOrders.length]
  );

  const recordSubcontractReturn = useCallback(
    (id: string, returnedGoodQty: number, rejectedQty: number, materialReturnedSummary: string) => {
      setState((prev) => ({
        ...prev,
        subcontractWorkOrders: prev.subcontractWorkOrders.map((w) => {
          if (w.id !== id) return w;
          const totalReturned = w.returnedGoodQty + Math.max(0, returnedGoodQty);
          const totalRej = w.rejectedQty + Math.max(0, rejectedQty);
          const status: SubcontractWorkOrder['status'] =
            totalReturned + totalRej >= w.issuedQty ? 'Completed' : 'Partially Returned';
          return {
            ...w,
            returnedGoodQty: totalReturned,
            rejectedQty: totalRej,
            materialReturnedSummary,
            status,
          };
        }),
        auditLogs: [logAudit('RECORDED_SUBCONTRACT_RETURN', 'Factory Ops', `WO ${id}: +${returnedGoodQty} good, +${rejectedQty} rej`), ...prev.auditLogs].slice(0, 150),
      }));
      notify('Subcontract return updated.');
    },
    [logAudit, notify]
  );

  const addGateVehicle = useCallback(
    (log: Omit<GateVehicleLog, 'id' | 'entryNo' | 'status'>) => {
      const next: GateVehicleLog = {
        ...log,
        id: `veh-${Date.now()}`,
        entryNo: `GATE-${String(120 + state.gateVehicles.length).padStart(3, '0')}`,
        status: 'Inside',
      };
      setState((prev) => ({ ...prev, gateVehicles: [next, ...prev.gateVehicles] }));
      notify(`Vehicle ${next.vehicleNumber} logged inside (${next.entryNo}).`);
    },
    [notify, state.gateVehicles.length]
  );

  const markGateVehicleExit = useCallback(
    (id: string) => {
      const exitTime = new Date().toISOString().replace('T', ' ').slice(0, 16);
      setState((prev) => ({
        ...prev,
        gateVehicles: prev.gateVehicles.map((v) =>
          v.id === id ? { ...v, status: 'Exited', exitTime } : v
        ),
      }));
      notify('Vehicle exit recorded.');
    },
    [notify]
  );

  const addSparePart = useCallback(
    (part: Omit<SparePart, 'id'>) => {
      setState((prev) => ({ ...prev, spareParts: [{ ...part, id: `sp-${Date.now()}` }, ...prev.spareParts] }));
      notify(`Spare part "${part.name}" added.`);
    },
    [notify]
  );

  const adjustSparePartQty = useCallback(
    (id: string, delta: number): { ok: boolean; error?: string } => {
      const part = state.spareParts.find((p) => p.id === id);
      if (!part) return { ok: false, error: 'Spare part not found.' };
      const nextQty = part.availableQty + delta;
      if (nextQty < 0) return { ok: false, error: 'Insufficient spare part quantity.' };
      setState((prev) => ({
        ...prev,
        spareParts: prev.spareParts.map((p) =>
          p.id === id
            ? { ...p, availableQty: nextQty, lastUsedDate: delta < 0 ? new Date().toISOString().slice(0, 10) : p.lastUsedDate }
            : p
        ),
      }));
      notify(`${part.name} stock updated to ${nextQty}.`);
      return { ok: true };
    },
    [notify, state.spareParts]
  );

  const addFactoryAsset = useCallback(
    (asset: Omit<FactoryAsset, 'id'>) => {
      setState((prev) => ({
        ...prev,
        factoryAssets: [{ ...asset, id: `ast-${Date.now()}` }, ...prev.factoryAssets],
        auditLogs: [logAudit('ADDED_FACTORY_ASSET', 'Factory Ops', `${asset.assetCode}: ${asset.name}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Asset "${asset.name}" registered.`);
    },
    [logAudit, notify]
  );

  const addLCRecord = useCallback(
    (lc: Omit<LCRecord, 'id'>) => {
      setState((prev) => ({
        ...prev,
        lcRecords: [{ ...lc, id: `lc-${Date.now()}` }, ...prev.lcRecords],
        auditLogs: [logAudit('CREATED_LC', 'Commercial LC', `${lc.lcType} ${lc.lcNumber} (${lc.currency} ${lc.amount.toLocaleString()})`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`${lc.lcType} ${lc.lcNumber} recorded.`);
    },
    [logAudit, notify]
  );

  const updateLCStatus = useCallback(
    (id: string, status: LCRecord['status']) => {
      setState((prev) => ({
        ...prev,
        lcRecords: prev.lcRecords.map((l) => (l.id === id ? { ...l, status } : l)),
      }));
      notify(`LC status updated to ${status}.`);
    },
    [notify]
  );

  const addFactoryDocument = useCallback(
    (docItem: Omit<FactoryDocument, 'id' | 'docNo' | 'uploadedAt'>) => {
      const next: FactoryDocument = {
        ...docItem,
        id: `fdoc-${Date.now()}`,
        docNo: `DOC-2026-${String(210 + state.factoryDocuments.length).padStart(3, '0')}`,
        uploadedAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        factoryDocuments: [next, ...prev.factoryDocuments],
        auditLogs: [logAudit('ADDED_DOCUMENT', 'Documents', `${next.docNo}: ${next.title}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Document "${next.title}" archived in vault.`);
    },
    [logAudit, notify, state.factoryDocuments.length]
  );

  const addApprovalRequest = useCallback(
    (req: Omit<InternalApprovalRequest, 'id' | 'requestNo' | 'requestedAt' | 'status'>) => {
      const next: InternalApprovalRequest = {
        ...req,
        id: `apr-${Date.now()}`,
        requestNo: `APR-2026-${String(80 + state.approvalRequests.length).padStart(3, '0')}`,
        requestedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending',
      };
      setState((prev) => ({ ...prev, approvalRequests: [next, ...prev.approvalRequests] }));
      notify(`Approval request ${next.requestNo} submitted.`);
    },
    [notify, state.approvalRequests.length]
  );

  const decideApprovalRequest = useCallback(
    (id: string, decision: 'Approved' | 'Rejected', note: string, mfaVerifiedAt?: string) => {
      const actor = user?.displayName || state.currentRole;
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      setState((prev) => ({
        ...prev,
        approvalRequests: prev.approvalRequests.map((r) =>
          r.id === id
            ? { ...r, status: decision, decisionBy: actor, decisionAt: now, decisionNote: note || (mfaVerifiedAt ? `MFA verified at ${mfaVerifiedAt}` : '') }
            : r
        ),
        auditLogs: [logAudit('DECIDED_APPROVAL', 'Approvals', `Request ${id} → ${decision}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify(`Approval request ${decision}.`);
    },
    [logAudit, notify, state.currentRole, user?.displayName]
  );

  const updateComplianceDoc = useCallback(
    (id: string, patch: Partial<ComplianceDocument>) => {
      setState((prev) => ({
        ...prev,
        complianceDocs: prev.complianceDocs.map((d) => (d.id === id ? { ...d, ...patch } : d)),
        auditLogs: [logAudit('UPDATED_COMPLIANCE', 'Compliance', `Updated record ${id}`), ...prev.auditLogs].slice(0, 150),
      }));
      notify('Compliance / CAPA record updated.');
    },
    [logAudit, notify]
  );

  const restoreBackupState = useCallback(
    (parsed: unknown): { ok: boolean; error?: string } => {
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Backup file is not a valid JSON object.' };
      }
      const candidate = parsed as Partial<ERPState>;
      if (!candidate.company || !Array.isArray(candidate.orders) || !Array.isArray(candidate.employees)) {
        return { ok: false, error: 'Backup JSON is missing required ERP sections (company, orders, employees).' };
      }
      const restored = mergeWithSeedDefaults(candidate);
      restored.auditLogs = [
        logAudit('RESTORED_BACKUP', 'Settings', 'Restored ERP state from verified JSON backup file'),
        ...restored.auditLogs,
      ].slice(0, 150);
      setState(restored);
      notify('ERP backup restored successfully.');
      return { ok: true };
    },
    [logAudit, notify]
  );

  const addQualityInspection = useCallback(
    (insp: Omit<QualityInspection, 'id' | 'inspectionNo'>) => {
      const next: QualityInspection = {
        ...insp,
        id: `qc-${Date.now()}`,
        inspectionNo: `QC-2026-${320 + state.qualityInspections.length}`,
      };
      setState((prev) => ({
        ...prev,
        qualityInspections: [next, ...prev.qualityInspections],
        auditLogs: [logAudit('LOGGED_QC', 'Quality', `${next.stage} on ${next.orderCode}: ${next.result}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Inspection ${next.inspectionNo} recorded (${next.result}).`);
    },
    [logAudit, notify, state.qualityInspections.length]
  );

  const addPurchaseOrder = useCallback(
    (po: Omit<PurchaseOrder, 'id' | 'poNo'>) => {
      const next: PurchaseOrder = {
        ...po,
        id: `po-${Date.now()}`,
        poNo: `PO-SUP-2026-${90 + state.purchaseOrders.length}`,
      };
      setState((prev) => ({
        ...prev,
        purchaseOrders: [next, ...prev.purchaseOrders],
        auditLogs: [logAudit('CREATED_PO', 'Purchase', `Created ${next.poNo} for ${next.supplierName}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Purchase Order ${next.poNo} created.`);
    },
    [logAudit, notify, state.purchaseOrders.length]
  );

  const updatePurchaseOrderStatus = useCallback(
    (id: string, status: PurchaseOrder['status']) => {
      setState((prev) => ({
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((p) => (p.id === id ? { ...p, status } : p)),
      }));
      notify(`Purchase Order marked as ${status}.`);
    },
    [notify]
  );

  const addSupplier = useCallback(
    (sup: Omit<Supplier, 'id'>) => {
      const next: Supplier = { ...sup, id: `sup-${Date.now()}` };
      setState((prev) => ({ ...prev, suppliers: [next, ...prev.suppliers] }));
      notify(`Supplier "${next.name}" added.`);
    },
    [notify]
  );

  const addShipment = useCallback(
    (shp: Omit<ShipmentRecord, 'id' | 'shipmentNo'>) => {
      const next: ShipmentRecord = {
        ...shp,
        id: `shp-${Date.now()}`,
        shipmentNo: `SHP-2026-${60 + state.shipments.length}`,
      };
      setState((prev) => ({
        ...prev,
        shipments: [next, ...prev.shipments],
        orders: prev.orders.map((o) =>
          o.id === shp.orderId
            ? { ...o, shippedQty: o.shippedQty + shp.qtyShipped }
            : o
        ),
        auditLogs: [logAudit('CREATED_SHIPMENT', 'Shipment', `${next.shipmentNo} (${next.cbm} CBM)`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Shipment ${next.shipmentNo} scheduled (${next.cbm} CBM).`);
    },
    [logAudit, notify, state.shipments.length]
  );

  const toggleShipmentDoc = useCallback(
    (id: string, docKey: keyof ShipmentRecord['docsChecklist']) => {
      setState((prev) => ({
        ...prev,
        shipments: prev.shipments.map((s) =>
          s.id === id
            ? { ...s, docsChecklist: { ...s.docsChecklist, [docKey]: !s.docsChecklist[docKey] } }
            : s
        ),
      }));
    },
    []
  );

  const postJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'id' | 'voucherNo' | 'createdBy'>): { ok: boolean; error?: string } => {
      if (entry.totalDebit <= 0 || Math.abs(entry.totalDebit - entry.totalCredit) > 0.01) {
        return { ok: false, error: 'Double-entry journal must be balanced (Debit = Credit > 0).' };
      }
      const next: JournalEntry = {
        ...entry,
        id: `jrn-${Date.now()}`,
        voucherNo: `JV-2026-${1110 + state.journalEntries.length}`,
        createdBy: user?.displayName || state.currentRole,
      };
      setState((prev) => ({
        ...prev,
        journalEntries: [next, ...prev.journalEntries],
        accounts: prev.accounts.map((acc) => {
          const accLines = next.lines.filter((l) => l.accountId === acc.id);
          if (!accLines.length) return acc;
          const debitSum = accLines.reduce((s, l) => s + l.debit, 0);
          const creditSum = accLines.reduce((s, l) => s + l.credit, 0);
          const delta =
            acc.type === 'Asset' || acc.type === 'Expense'
              ? debitSum - creditSum
              : creditSum - debitSum;
          return { ...acc, balance: acc.balance + delta };
        }),
        auditLogs: [logAudit('POSTED_JOURNAL', 'Accounts', `Voucher ${next.voucherNo} balanced at ৳${next.totalDebit.toLocaleString()}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify(`Journal voucher ${next.voucherNo} posted.`);
      return { ok: true };
    },
    [logAudit, notify, state.currentRole, state.journalEntries.length, user?.displayName]
  );

  const reverseJournalEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.map((j) =>
          j.id === id ? { ...j, status: 'Reversed' } : j
        ),
        auditLogs: [logAudit('REVERSED_JOURNAL', 'Accounts', `Reversed voucher ${id}`), ...prev.auditLogs].slice(0, 100),
      }));
      notify('Journal voucher marked as Reversed.', 'info');
    },
    [logAudit, notify]
  );

  const addMachine = useCallback(
    (m: Omit<MachineAsset, 'id'>) => {
      setState((prev) => ({
        ...prev,
        machines: [{ ...m, id: `mch-${Date.now()}` }, ...prev.machines],
      }));
      notify(`Machine ${m.machineCode} registered.`);
    },
    [notify]
  );

  const updateMachineStatus = useCallback(
    (id: string, status: MachineAsset['status']) => {
      setState((prev) => ({
        ...prev,
        machines: prev.machines.map((m) => (m.id === id ? { ...m, status } : m)),
      }));
      notify(`Machine status changed to ${status}.`);
    },
    [notify]
  );

  const addComplianceDoc = useCallback(
    (d: Omit<ComplianceDocument, 'id'>) => {
      setState((prev) => ({
        ...prev,
        complianceDocs: [{ ...d, id: `doc-${Date.now()}` }, ...prev.complianceDocs],
      }));
      notify(`Compliance record "${d.title}" added.`);
    },
    [notify]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const updateCompanyConfig = useCallback(
    (patch: Partial<CompanyConfig>) => {
      setState((prev) => ({
        ...prev,
        company: { ...prev.company, ...patch },
        auditLogs: [logAudit('UPDATED_SETTINGS', 'Settings', 'Updated company or currency settings'), ...prev.auditLogs].slice(0, 100),
      }));
      notify('Settings saved successfully.');
    },
    [logAudit, notify]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedERPState();
    setState(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    notify('Demo workspace reset to initial sample factory data.', 'info');
  }, [notify]);

  return (
    <ERPContext.Provider
      value={{
        state,
        user,
        authReady,
        isDemoSession,
        darkMode,
        activeModule,
        globalSearch,
        toasts,
        firestoreConnected,
        setActiveModule,
        setGlobalSearch,
        toggleDarkMode: () => setDarkMode((d) => !d),
        setLanguage,
        setDisplayCurrency,
        setActiveFactory,
        setCurrentRole,
        signInWithGoogle,
        enterDemoWorkspace,
        logout,
        notify,
        dismissToast,
        fmt,
        addBuyer,
        updateBuyer,
        addOrder,
        updateOrderStatus,
        toggleOrderApproval,
        toggleOrderTna,
        addProductionEntry,
        addInventoryItem,
        recordStockTransaction,
        saveCostingSheet,
        saveFabricBooking,
        addEmployee,
        markAttendance,
        generatePayrollForEmployee,
        updatePayrollStatus,
        advancePayrollStage,
        togglePayrollLock,
        postPayrollToAccounting,
        upsertBankAccount,
        verifyBankAccount,
        addBankTemplate,
        createBankSalaryBatch,
        authorizeBankBatch,
        markBankBatchExported,
        importBankConfirmations,
        retryFailedBankTransactions,
        addLoan,
        addLeaveRequest,
        updateLeaveStatus,
        addNotice,
        setActiveSelfServiceEmpId,
        addSubcontractFactory,
        addSubcontractWorkOrder,
        recordSubcontractReturn,
        addGateVehicle,
        markGateVehicleExit,
        addSparePart,
        adjustSparePartQty,
        addFactoryAsset,
        addLCRecord,
        updateLCStatus,
        addFactoryDocument,
        addApprovalRequest,
        decideApprovalRequest,
        updateComplianceDoc,
        restoreBackupState,
        addQualityInspection,
        addPurchaseOrder,
        updatePurchaseOrderStatus,
        addSupplier,
        addShipment,
        toggleShipmentDoc,
        postJournalEntry,
        reverseJournalEntry,
        addMachine,
        updateMachineStatus,
        addComplianceDoc,
        markNotificationRead,
        markAllNotificationsRead,
        updateCompanyConfig,
        resetDemoData,
      }}
    >
      {children}
    </ERPContext.Provider>
  );
}

export function useERP() {
  const ctx = useContext(ERPContext);
  if (!ctx) throw new Error('useERP must be used within ERPProvider');
  return ctx;
}
