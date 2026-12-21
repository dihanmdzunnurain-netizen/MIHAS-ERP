import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ERPProvider, useERP } from './context/ERPContext';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { DashboardModule } from './modules/DashboardModule';
import { BuyersModule } from './modules/BuyersModule';
import { OrdersModule } from './modules/OrdersModule';
import { ProductionModule } from './modules/ProductionModule';
import { InventoryModule } from './modules/InventoryModule';
import { CostingModule } from './modules/CostingModule';
import { FabricBookingModule } from './modules/FabricBookingModule';
import { HRPayrollModule } from './modules/HRPayrollModule';
import { BankPayrollModule } from './modules/BankPayrollModule';
import { EmployeePortalModule } from './modules/EmployeePortalModule';
import { QualityModule } from './modules/QualityModule';
import { PurchaseModule } from './modules/PurchaseModule';
import { ShipmentModule } from './modules/ShipmentModule';
import { CommercialLCModule } from './modules/CommercialLCModule';
import { AccountsModule } from './modules/AccountsModule';
import { MaintenanceModule } from './modules/MaintenanceModule';
import { FactoryOpsModule } from './modules/FactoryOpsModule';
import { ReportsModule } from './modules/ReportsModule';
import { SettingsModule } from './modules/SettingsModule';

function ERPContent() {
  const { user, authReady, isDemoSession, activeModule } = useERP();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Loading MIHAS ERP...
      </div>
    );
  }

  if (!user && !isDemoSession) {
    return <LoginScreen />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard': return <DashboardModule />;
      case 'buyers': return <BuyersModule />;
      case 'orders': return <OrdersModule />;
      case 'production': return <ProductionModule />;
      case 'inventory': return <InventoryModule />;
      case 'costing': return <CostingModule />;
      case 'fabric_booking': return <FabricBookingModule />;
      case 'hr_payroll': return <HRPayrollModule />;
      case 'bank_payroll': return <BankPayrollModule />;
      case 'employee_portal': return <EmployeePortalModule />;
      case 'quality': return <QualityModule />;
      case 'purchase': return <PurchaseModule />;
      case 'shipment': return <ShipmentModule />;
      case 'commercial_lc': return <CommercialLCModule />;
      case 'accounts': return <AccountsModule />;
      case 'maintenance': return <MaintenanceModule />;
      case 'factory_ops': return <FactoryOpsModule />;
      case 'reports': return <ReportsModule />;
      case 'settings': return <SettingsModule />;
      default: return <DashboardModule />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ERPProvider>
        <ERPContent />
      </ERPProvider>
    </ErrorBoundary>
  );
}
