/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Dormitory, Employee, DormBill, SystemState, AdminAccount } from './types';
import { getInitialDemoState } from './utils/calculation';
import DormList from './components/DormList';
import EmployeeList from './components/EmployeeList';
import BillInput from './components/BillInput';
import CalculationSummary from './components/CalculationSummary';
import DataBackup from './components/DataBackup';
import Login from './components/Login';
import AdminList from './components/AdminList';
import { Calculator, ClipboardList, Users, Home, Database, Bolt, Droplet, Zap, LogOut, Shield, User } from 'lucide-react';

const LOCAL_STORAGE_KEY = 'dorm_utilities_splitter_state_v1';

export default function App() {
  const [state, setState] = useState<SystemState>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    let loadedState: SystemState;
    if (saved) {
      try {
        loadedState = JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse saved state, loading default demo data", e);
        loadedState = getInitialDemoState();
      }
    } else {
      loadedState = getInitialDemoState();
    }

    // Migration / Safety check: Ensure admins array exists and is populated
    if (!loadedState.admins || loadedState.admins.length === 0) {
      loadedState.admins = [
        { id: "admin-1", username: "admin", password: "admin123", name: "系统超级管理员", role: "super", createdAt: "2026-06-29" }
      ];
    }
    return loadedState;
  });

  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    return localStorage.getItem('dorm_utilities_user');
  });

  const handleLogin = (username: string) => {
    setCurrentUser(username);
    localStorage.setItem('dorm_utilities_user', username);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('dorm_utilities_user');
  };

  const [activeTab, setActiveTab] = useState<'summary' | 'bills' | 'employees' | 'dorms' | 'admins' | 'backup'>('summary');

  // Sync state to local storage
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // --- CRUD Handlers for Dormitories ---
  const handleAddDorm = (newDorm: Omit<Dormitory, 'id'>) => {
    const id = `dorm-${Date.now()}`;
    setState(prev => ({
      ...prev,
      dormitories: [...prev.dormitories, { id, ...newDorm }],
    }));
  };

  const handleAddDorms = (newDorms: Omit<Dormitory, 'id'>[]) => {
    const now = Date.now();
    const dormsWithId = newDorms.map((dorm, index) => ({
      id: `dorm-${now}-${index}`,
      ...dorm,
    }));
    setState(prev => ({
      ...prev,
      dormitories: [...prev.dormitories, ...dormsWithId],
    }));
  };

  const handleUpdateDorm = (updated: Dormitory) => {
    setState(prev => ({
      ...prev,
      dormitories: prev.dormitories.map(d => d.id === updated.id ? updated : d),
    }));
  };

  const handleDeleteDorm = (id: string) => {
    setState(prev => ({
      ...prev,
      dormitories: prev.dormitories.filter(d => d.id !== id),
      // Also clean up any bills associated with this dorm
      bills: prev.bills.filter(b => b.dormId !== id),
    }));
  };

  // --- CRUD Handlers for Employees ---
  const handleAddEmployee = (newEmp: Omit<Employee, 'id'>) => {
    const id = `emp-${Date.now()}`;
    setState(prev => ({
      ...prev,
      employees: [...prev.employees, { id, ...newEmp }],
    }));
  };

  const handleAddEmployees = (newEmps: Omit<Employee, 'id'>[]) => {
    const now = Date.now();
    const empsWithId = newEmps.map((emp, index) => ({
      id: `emp-${now}-${index}`,
      ...emp,
    }));
    setState(prev => ({
      ...prev,
      employees: [...prev.employees, ...empsWithId],
    }));
  };

  const handleUpdateEmployee = (updated: Employee) => {
    setState(prev => ({
      ...prev,
      employees: prev.employees.map(e => e.id === updated.id ? updated : e),
    }));
  };

  const handleDeleteEmployee = (id: string) => {
    setState(prev => ({
      ...prev,
      employees: prev.employees.filter(e => e.id !== id),
    }));
  };

  // --- Bill Entry Handler ---
  const handleSaveBills = (
    period: string,
    startDate: string,
    endDate: string,
    list: { dormId: string; waterCost: number; electricityCost: number }[]
  ) => {
    setState(prev => {
      // Remove any existing bills for this period
      const otherBills = prev.bills.filter(b => b.billingPeriod !== period);
      
      // Create new bills
      const newBills: DormBill[] = list.map((item, index) => ({
        id: `bill-${Date.now()}-${index}-${item.dormId}`,
        dormId: item.dormId,
        billingPeriod: period,
        startDate,
        endDate,
        waterCost: item.waterCost,
        electricityCost: item.electricityCost,
      }));

      return {
        ...prev,
        bills: [...otherBills, ...newBills],
      };
    });
  };

  const handleImportBills = (importedBills: DormBill[]) => {
    setState(prev => {
      const updatedBills = [...prev.bills];
      importedBills.forEach(newBill => {
        const existingIdx = updatedBills.findIndex(
          b => b.dormId === newBill.dormId && b.billingPeriod === newBill.billingPeriod
        );
        if (existingIdx !== -1) {
          updatedBills[existingIdx] = newBill;
        } else {
          updatedBills.push(newBill);
        }
      });
      return {
        ...prev,
        bills: updatedBills,
      };
    });
  };

  // --- CRUD Handlers for Administrators ---
  const handleAddAdmin = (newAdmin: Omit<AdminAccount, 'id'>) => {
    const id = `admin-${Date.now()}`;
    setState(prev => ({
      ...prev,
      admins: [...(prev.admins || []), { id, ...newAdmin }],
    }));
  };

  const handleUpdateAdmin = (updated: AdminAccount) => {
    setState(prev => ({
      ...prev,
      admins: (prev.admins || []).map(a => a.id === updated.id ? updated : a),
    }));
  };

  const handleDeleteAdmin = (id: string) => {
    setState(prev => ({
      ...prev,
      admins: (prev.admins || []).filter(a => a.id !== id),
    }));
  };

  // --- Data Backup & System Restore Handlers ---
  const handleImportState = (importedState: SystemState) => {
    // Keep or restore admins if imported state doesn't have them
    const hasAdmins = importedState.admins && importedState.admins.length > 0;
    const finalState = {
      ...importedState,
      admins: hasAdmins ? importedState.admins : state.admins
    };
    setState(finalState);
  };

  const handleResetState = () => {
    const demo = getInitialDemoState();
    // Keep administrators even after a state reset so they aren't locked out!
    demo.admins = state.admins;
    setState(demo);
  };

  if (!currentUser) {
    return <Login onLogin={handleLogin} admins={state.admins || []} />;
  }

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans">
      {/* Top Professional Header Bar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Logo & Slogan */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-sm flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                公司宿舍水电分摊管理系统
                <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded">v1.0 Standard</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-medium">按在宿“人·天”数精准公摊，一键导出财务核算报表</p>
            </div>
          </div>

          {/* Quick Info Summary & User Controls */}
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600 flex-wrap justify-end">
            <div className="flex items-center gap-4 border-r border-slate-200 pr-4">
              <div className="flex items-center gap-1">
                <Home className="w-3.5 h-3.5 text-slate-400" />
                <span>宿舍: <strong className="text-slate-800">{state.dormitories.length}</strong> 间</span>
              </div>
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span>在宿职工: <strong className="text-slate-800">{state.employees.filter(e => !e.checkOutDate).length}</strong> 人</span>
              </div>
              <div className="flex items-center gap-1">
                <ClipboardList className="w-3.5 h-3.5 text-slate-400" />
                <span>历史账单: <strong className="text-slate-800">{state.bills.length}</strong> 笔</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-semibold">
                <User className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                {currentUser}
              </span>
              <button
                id="btn-logout"
                onClick={handleLogout}
                className="flex items-center gap-1 px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer font-semibold"
                title="退出登录"
              >
                <LogOut className="w-3.5 h-3.5" />
                退出
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto scrollbar-none whitespace-nowrap bg-white rounded-xl p-1 shadow-2xs border border-slate-100">
          <button
            id="tab-summary"
            onClick={() => setActiveTab('summary')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'summary'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
            }`}
          >
            <Calculator className="w-4 h-4" />
            水电分摊结算中心
          </button>
          
          <button
            id="tab-bills"
            onClick={() => setActiveTab('bills')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'bills'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            原始公摊账单录入
          </button>
          
          <button
            id="tab-employees"
            onClick={() => setActiveTab('employees')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'employees'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
            }`}
          >
            <Users className="w-4 h-4" />
            职工宿位管理
          </button>
          
          <button
            id="tab-dorms"
            onClick={() => setActiveTab('dorms')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'dorms'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
            }`}
          >
            <Home className="w-4 h-4" />
            宿舍房间管理
          </button>
          
          <button
            id="tab-admins"
            onClick={() => setActiveTab('admins')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'admins'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
            }`}
          >
            <Shield className="w-4 h-4" />
            管理员账号管理
          </button>

          <button
            id="tab-backup"
            onClick={() => setActiveTab('backup')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
            }`}
          >
            <Database className="w-4 h-4" />
            单数据文件备份
          </button>
        </div>

        {/* Tab View Contents */}
        <div className="bg-transparent rounded-2xl min-h-[450px]">
          {activeTab === 'summary' && (
            <div className="animate-fadeIn">
              <CalculationSummary
                dormitories={state.dormitories}
                employees={state.employees}
                bills={state.bills}
              />
            </div>
          )}

          {activeTab === 'bills' && (
            <div className="animate-fadeIn">
              <BillInput
                bills={state.bills}
                dormitories={state.dormitories}
                onSaveBills={handleSaveBills}
                onImportBills={handleImportBills}
              />
            </div>
          )}

          {activeTab === 'employees' && (
            <div className="animate-fadeIn">
              <EmployeeList
                employees={state.employees}
                dormitories={state.dormitories}
                onAddEmployee={handleAddEmployee}
                onAddEmployees={handleAddEmployees}
                onUpdateEmployee={handleUpdateEmployee}
                onDeleteEmployee={handleDeleteEmployee}
              />
            </div>
          )}

          {activeTab === 'dorms' && (
            <div className="animate-fadeIn">
              <DormList
                dormitories={state.dormitories}
                employees={state.employees}
                onAddDorm={handleAddDorm}
                onAddDorms={handleAddDorms}
                onUpdateDorm={handleUpdateDorm}
                onDeleteDorm={handleDeleteDorm}
              />
            </div>
          )}

          {activeTab === 'admins' && (
            <div className="animate-fadeIn">
              <AdminList
                admins={state.admins || []}
                currentUser={currentUser}
                onAddAdmin={handleAddAdmin}
                onUpdateAdmin={handleUpdateAdmin}
                onDeleteAdmin={handleDeleteAdmin}
              />
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="animate-fadeIn">
              <DataBackup
                systemState={state}
                onImportState={handleImportState}
                onResetState={handleResetState}
              />
            </div>
          )}
        </div>
      </main>

      {/* Modern Footer */}
      <footer className="bg-white border-t border-slate-100 py-6 mt-12 text-center text-slate-400 text-[10px] font-medium leading-relaxed">
        <p>© 2026 宿舍水电分摊财务计算系统 · 专为财务与行政管理定制</p>
        <p className="text-slate-300 mt-1">本地安全运行 · 单文件物理备份 · 支持 Excel (WPS/Office) 导出与数据归档</p>
      </footer>
    </div>
  );
}

