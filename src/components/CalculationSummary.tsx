/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Dormitory, Employee, DormBill, CalculationPeriodSummary } from '../types';
import { calculatePeriodShares, exportSummaryToExcel } from '../utils/calculation';
import { Calculator, Download, Search, AlertTriangle, Calendar, Users, Lightbulb, Droplets, Banknote } from 'lucide-react';

interface CalculationSummaryProps {
  dormitories: Dormitory[];
  employees: Employee[];
  bills: DormBill[];
}

export default function CalculationSummary({
  dormitories,
  employees,
  bills,
}: CalculationSummaryProps) {
  // Get all unique billing periods in the database to offer as options
  const periods = useMemo(() => {
    const list = bills.map(b => b.billingPeriod);
    // Add current month in case there are no bills yet
    const d = new Date();
    const currentStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    list.push(currentStr);
    
    // De-duplicate and sort descending
    return Array.from(new Set(list)).sort().reverse();
  }, [bills]);

  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterDormId, setFilterDormId] = useState('all');

  // Find start/end date for the selected period
  const periodInfo = useMemo(() => {
    const periodBills = bills.filter(b => b.billingPeriod === selectedPeriod);
    if (periodBills.length > 0) {
      return {
        startDate: periodBills[0].startDate,
        endDate: periodBills[0].endDate,
      };
    }
    // Fallback defaults
    const [yearStr, monthStr] = selectedPeriod.split('-');
    const year = parseInt(yearStr) || new Date().getFullYear();
    const month = parseInt(monthStr) || (new Date().getMonth() + 1);
    const lastDay = new Date(year, month, 0).getDate();
    return {
      startDate: `${year}-${String(month).padStart(2, '0')}-01`,
      endDate: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }, [selectedPeriod, bills]);

  // Run calculation!
  const summaryResult = useMemo<CalculationPeriodSummary>(() => {
    return calculatePeriodShares(
      selectedPeriod,
      periodInfo.startDate,
      periodInfo.endDate,
      dormitories,
      employees,
      bills
    );
  }, [selectedPeriod, periodInfo, dormitories, employees, bills]);

  // Find if there are rooms with bills but zero occupancy days
  const unallocatedDorms = useMemo(() => {
    return summaryResult.dormResults.filter(
      r => r.totalPersonDays === 0 && (r.waterCost > 0 || r.electricityCost > 0)
    );
  }, [summaryResult]);

  // Filter individual shares for table display
  const tableRows = useMemo(() => {
    const rows: Array<{
      dormName: string;
      dormId: string;
      employeeName: string;
      checkInDate: string;
      checkOutDate: string | null;
      daysStayed: number;
      waterShare: number;
      electricityShare: number;
      totalShare: number;
    }> = [];

    summaryResult.dormResults.forEach(dorm => {
      // If we are filtering by a specific dorm, skip others
      if (filterDormId !== 'all' && dorm.dormId !== filterDormId) return;

      dorm.shares.forEach(share => {
        // If we have a search query, check matches
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = share.employeeName.toLowerCase().includes(q);
          const matchesDorm = dorm.dormName.toLowerCase().includes(q);
          if (!matchesName && !matchesDorm) return;
        }

        rows.push({
          dormName: dorm.dormName,
          dormId: dorm.dormId,
          employeeName: share.employeeName,
          checkInDate: share.checkInDate,
          checkOutDate: share.checkOutDate,
          daysStayed: share.daysStayed,
          waterShare: share.waterShare,
          electricityShare: share.electricityShare,
          totalShare: share.totalShare,
        });
      });
    });

    return rows;
  }, [summaryResult, searchQuery, filterDormId]);

  // Combined totals of matching rows
  const tableTotals = useMemo(() => {
    return tableRows.reduce(
      (acc, r) => {
        acc.days += r.daysStayed;
        acc.water += r.waterShare;
        acc.elec += r.electricityShare;
        acc.total += r.totalShare;
        return acc;
      },
      { days: 0, water: 0, elec: 0, total: 0 }
    );
  }, [tableRows]);

  const handleExport = () => {
    if (summaryResult.dormResults.length === 0) {
      alert("无可分摊的宿舍账单数据！");
      return;
    }
    exportSummaryToExcel(summaryResult, employees, dormitories);
  };

  return (
    <div className="space-y-6">
      {/* Selection Panel & Core Action */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-indigo-500" />
            月度水电公摊结算中心
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            当前账期时间段: <strong className="text-slate-700">{periodInfo.startDate}</strong> 至 <strong className="text-slate-700">{periodInfo.endDate}</strong> (共分摊天数)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-medium text-slate-600 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              选择结算账期:
            </span>
            <select
              id="select-period-calculator"
              value={selectedPeriod}
              onChange={e => setSelectedPeriod(e.target.value)}
              className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
            >
              {periods.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <button
            id="btn-export-excel"
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer w-full sm:w-auto"
          >
            <Download className="w-4 h-4" />
            导出 Excel 报表
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Cost */}
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 p-4 rounded-xl text-white shadow-xs">
          <div className="flex justify-between items-start">
            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-100/90">本期水电总额</p>
            <Banknote className="w-4 h-4 text-indigo-200" />
          </div>
          <p className="text-xl font-bold mt-2">¥ {summaryResult.totalCost.toFixed(2)}</p>
          <p className="text-[10px] text-indigo-100/70 mt-1">公摊费用合计</p>
        </div>

        {/* Card 2: Water Cost */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
          <div className="flex justify-between items-start">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">本期总水费</p>
            <Droplets className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-xl font-bold text-slate-800 mt-2">¥ {summaryResult.totalWaterCost.toFixed(2)}</p>
          <p className="text-[10px] text-slate-400 mt-1">占比: {summaryResult.totalCost > 0 ? `${Math.round((summaryResult.totalWaterCost / summaryResult.totalCost) * 100)}%` : '0%'}</p>
        </div>

        {/* Card 3: Electricity Cost */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
          <div className="flex justify-between items-start">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">本期总电费</p>
            <Lightbulb className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl font-bold text-slate-800 mt-2">¥ {summaryResult.totalElectricityCost.toFixed(2)}</p>
          <p className="text-[10px] text-slate-400 mt-1">占比: {summaryResult.totalCost > 0 ? `${Math.round((summaryResult.totalElectricityCost / summaryResult.totalCost) * 100)}%` : '0%'}</p>
        </div>

        {/* Card 4: Total Person-Days */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
          <div className="flex justify-between items-start">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">本期公摊总人天</p>
            <Users className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-slate-800 mt-2">
            {summaryResult.dormResults.reduce((acc, d) => acc + d.totalPersonDays, 0)} <span className="text-xs font-normal text-slate-500">人·天</span>
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            参与公摊总数: {summaryResult.dormResults.reduce((acc, d) => acc + d.shares.length, 0)} 人
          </p>
        </div>
      </div>

      {/* Warnings & Alerts */}
      {unallocatedDorms.length > 0 && (
        <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 flex gap-3 text-rose-900 animate-fadeIn text-xs">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">⚠️ 检测到无法分摊的账单：</p>
            <p className="text-rose-700 mt-1">以下房间在本期有水电费记录，但<strong>无任何在宿员工</strong>（总人天为0）。由于没有住客，这些房间的水电费无法被分摊：</p>
            <ul className="list-disc list-inside mt-1.5 font-mono space-y-0.5 text-[11px]">
              {unallocatedDorms.map(d => (
                <li key={d.dormId}>
                  {d.dormName} (水费: ¥{d.waterCost}, 电费: ¥{d.electricityCost})
                </li>
              ))}
            </ul>
            <p className="text-[10px] text-rose-500 mt-2">
              *解决办法: 请在“员工管理”中为这些房间补登在宿员工信息，或去“账单录入”中将这些闲置空房的账单金额改为0。
            </p>
          </div>
        </div>
      )}

      {/* Details Table & Controls */}
      <div className="space-y-4">
        {/* Table Search and Filters */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              id="search-cal-result"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="搜索员工姓名或宿舍房间..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
            />
          </div>
          <div className="w-full md:w-56">
            <select
              id="filter-cal-dorm"
              value={filterDormId}
              onChange={e => setFilterDormId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value="all">显示全部宿舍</option>
              {dormitories.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Calculation Table */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
          {tableRows.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Calculator className="w-10 h-10 mx-auto text-slate-200 mb-2" />
              <p className="text-xs font-medium">本期无可结算的员工住宿记录</p>
              <p className="text-[10px] mt-1">请先去录入该账期下的宿舍水电总账单，并确保该宿舍有分配入职员工。</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100">
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">宿舍名称</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">员工姓名</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">入住日期</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">离退日期</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">本月计费人天</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">分摊水费 (元)</th>
                    <th className="px-5 py-3 text-xs font-medium text-slate-500">分摊电费 (元)</th>
                    <th className="px-5 py-3 text-xs font-semibold text-indigo-600">应缴总计 (元)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {tableRows.map((row, index) => (
                    <tr key={`${row.dormId}-${row.employeeName}-${index}`} className="hover:bg-slate-50/40 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-slate-800">{row.dormName}</td>
                      <td className="px-5 py-3.5 font-medium text-slate-700">{row.employeeName}</td>
                      <td className="px-5 py-3.5 text-slate-500">{row.checkInDate}</td>
                      <td className="px-5 py-3.5 text-slate-500">
                        {row.checkOutDate ? (
                          <span className="text-rose-600 font-medium">{row.checkOutDate} (已退)</span>
                        ) : (
                          <span className="text-emerald-600 font-medium">仍在宿</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-700">
                        {row.daysStayed} 天
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 font-medium">¥ {row.waterShare.toFixed(2)}</td>
                      <td className="px-5 py-3.5 text-slate-600 font-medium">¥ {row.electricityShare.toFixed(2)}</td>
                      <td className="px-5 py-3.5 text-indigo-700 font-bold bg-indigo-50/10">¥ {row.totalShare.toFixed(2)}</td>
                    </tr>
                  ))}
                  
                  {/* Summary row */}
                  <tr className="bg-slate-50/50 font-semibold border-t border-slate-200">
                    <td className="px-5 py-4 text-slate-700 text-xs" colSpan={4}>合计筛选结果</td>
                    <td className="px-5 py-4 text-slate-800 text-xs font-bold">{tableTotals.days} 天</td>
                    <td className="px-5 py-4 text-slate-800 text-xs font-bold">¥ {tableTotals.water.toFixed(2)}</td>
                    <td className="px-5 py-4 text-slate-800 text-xs font-bold">¥ {tableTotals.elec.toFixed(2)}</td>
                    <td className="px-5 py-4 text-indigo-700 text-sm font-bold bg-indigo-50/25">¥ {tableTotals.total.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
