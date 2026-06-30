/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { 
  Dormitory, 
  Employee, 
  DormBill, 
  CalculationPeriodSummary, 
  DormShareResult, 
  EmployeeShareResult,
  SystemState
} from '../types';

/**
 * Calculates the overlap days between an employee's stay [checkIn, checkOut] and a billing cycle [startDate, endDate]
 */
export function calculateOverlapDays(
  checkInStr: string,
  checkOutStr: string | null,
  startCycleStr: string,
  endCycleStr: string
): number {
  const startC = new Date(startCycleStr + 'T00:00:00');
  const endC = new Date(endCycleStr + 'T00:00:00');
  const startE = new Date(checkInStr + 'T00:00:00');
  const endE = checkOutStr ? new Date(checkOutStr + 'T00:00:00') : null;

  // Overlap start is the later of cycle start and employee check-in
  const overlapStart = startE > startC ? startE : startC;
  
  // Overlap end is the earlier of cycle end and employee check-out
  const overlapEnd = (endE && endE < endC) ? endE : endC;

  if (overlapStart <= overlapEnd) {
    const diffTime = overlapEnd.getTime() - overlapStart.getTime();
    return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }
  
  return 0;
}

/**
 * Run calculations for a specific period
 */
export function calculatePeriodShares(
  billingPeriod: string,
  startDate: string,
  endDate: string,
  dormitories: Dormitory[],
  employees: Employee[],
  bills: DormBill[]
): CalculationPeriodSummary {
  // Filter bills for this period
  const periodBills = bills.filter(b => b.billingPeriod === billingPeriod);
  
  let totalWaterCost = 0;
  let totalElectricityCost = 0;

  const dormResults: DormShareResult[] = [];

  // For each dormitory, calculate cost sharing
  dormitories.forEach(dorm => {
    // Find bill for this dorm in this period
    const bill = periodBills.find(b => b.dormId === dorm.id);
    const waterCost = bill ? bill.waterCost : 0;
    const electricityCost = bill ? bill.electricityCost : 0;
    
    totalWaterCost += waterCost;
    totalElectricityCost += electricityCost;

    // Find all employees assigned to this dorm
    const dormEmployees = employees.filter(emp => emp.dormId === dorm.id);

    // Calculate days stayed for each employee in this cycle
    const shares: EmployeeShareResult[] = [];
    let totalPersonDays = 0;

    dormEmployees.forEach(emp => {
      const daysStayed = calculateOverlapDays(
        emp.checkInDate,
        emp.checkOutDate,
        startDate,
        endDate
      );

      if (daysStayed > 0) {
        shares.push({
          employeeId: emp.id,
          employeeName: emp.name,
          checkInDate: emp.checkInDate,
          checkOutDate: emp.checkOutDate,
          daysStayed,
          waterShare: 0, // calculated below
          electricityShare: 0, // calculated below
          totalShare: 0 // calculated below
        });
        totalPersonDays += daysStayed;
      }
    });

    // Share costs based on daysStayed / totalPersonDays with strong consistency (no cents error)
    if (totalPersonDays > 0 && shares.length > 0) {
      let allocatedWaterSum = 0;
      let allocatedElectricitySum = 0;

      // Pass 1: Compute initial rounded share values to 2 decimal places
      shares.forEach(share => {
        const rawWater = (share.daysStayed / totalPersonDays) * waterCost;
        share.waterShare = Math.round(rawWater * 100) / 100;
        allocatedWaterSum += share.waterShare;

        const rawElectricity = (share.daysStayed / totalPersonDays) * electricityCost;
        share.electricityShare = Math.round(rawElectricity * 100) / 100;
        allocatedElectricitySum += share.electricityShare;
      });

      // Compute exact cents discrepancies (can be positive or negative)
      const waterDiff = Math.round((waterCost - allocatedWaterSum) * 100) / 100;
      const electricityDiff = Math.round((electricityCost - allocatedElectricitySum) * 100) / 100;

      // Adjust the employee with the most stayed days in this room to absorb the penny differences
      if (waterDiff !== 0 || electricityDiff !== 0) {
        let maxStayIndex = 0;
        let maxStayDays = shares[0].daysStayed;
        for (let i = 1; i < shares.length; i++) {
          if (shares[i].daysStayed > maxStayDays) {
            maxStayDays = shares[i].daysStayed;
            maxStayIndex = i;
          }
        }

        shares[maxStayIndex].waterShare = Math.round((shares[maxStayIndex].waterShare + waterDiff) * 100) / 100;
        shares[maxStayIndex].electricityShare = Math.round((shares[maxStayIndex].electricityShare + electricityDiff) * 100) / 100;
      }

      // Compute exact totalShare for each employee
      shares.forEach(share => {
        share.totalShare = Math.round((share.waterShare + share.electricityShare) * 100) / 100;
      });
    }

    dormResults.push({
      dormId: dorm.id,
      dormName: dorm.name,
      waterCost,
      electricityCost,
      totalCost: waterCost + electricityCost,
      totalPersonDays,
      shares
    });
  });

  return {
    billingPeriod,
    startDate,
    endDate,
    totalWaterCost,
    totalElectricityCost,
    totalCost: totalWaterCost + totalElectricityCost,
    dormResults
  };
}

/**
 * Export results to Excel with detailed tabs
 */
export function exportSummaryToExcel(
  summary: CalculationPeriodSummary,
  employees: Employee[],
  dormitories: Dormitory[]
): void {
  const wb = XLSX.utils.book_new();

  // --- SHEET 1: 个人分摊明细汇总 ---
  const summaryRows: any[][] = [];
  summaryRows.push([
    "月度水电分摊明细账单"
  ]);
  summaryRows.push([
    `账期: ${summary.billingPeriod}`,
    `结算范围: ${summary.startDate} 至 ${summary.endDate}`,
    `生成时间: ${new Date().toLocaleDateString()}`
  ]);
  summaryRows.push([]); // blank line
  summaryRows.push([
    "宿舍名称", 
    "员工姓名", 
    "入住日期", 
    "退宿/离职日期", 
    "本月计费天数", 
    "分摊水费 (元)", 
    "分摊电费 (元)", 
    "应缴合计 (元)"
  ]);

  let totalDays = 0;
  let totalWater = 0;
  let totalElectricity = 0;
  let totalCost = 0;

  summary.dormResults.forEach(dorm => {
    dorm.shares.forEach(share => {
      summaryRows.push([
        dorm.dormName,
        share.employeeName,
        share.checkInDate,
        share.checkOutDate || "在宿",
        share.daysStayed,
        Number(share.waterShare.toFixed(2)),
        Number(share.electricityShare.toFixed(2)),
        Number(share.totalShare.toFixed(2))
      ]);
      totalDays += share.daysStayed;
      totalWater += share.waterShare;
      totalElectricity += share.electricityShare;
      totalCost += share.totalShare;
    });
  });

  // Append grand totals
  summaryRows.push([
    "合计",
    "",
    "",
    "",
    totalDays,
    Number(totalWater.toFixed(2)),
    Number(totalElectricity.toFixed(2)),
    Number(totalCost.toFixed(2))
  ]);

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  
  // Set merge for title
  wsSummary['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, "个人分摊明细表");

  // --- SHEET 2: 宿舍公摊情况表 ---
  const dormRows: any[][] = [];
  dormRows.push(["宿舍公摊账单及人天统计"]);
  dormRows.push([`账期: ${summary.billingPeriod}`, `账期开始: ${summary.startDate}`, `账期结束: ${summary.endDate}`]);
  dormRows.push([]); // blank
  dormRows.push([
    "宿舍名称", 
    "水费总额 (元)", 
    "电费总额 (元)", 
    "宿舍总费用 (元)", 
    "总在宿人天数", 
    "日均水费/人 (元)", 
    "日均电费/人 (元)", 
    "入住人数"
  ]);

  summary.dormResults.forEach(dorm => {
    const waterPerDay = dorm.totalPersonDays > 0 ? dorm.waterCost / dorm.totalPersonDays : 0;
    const elecPerDay = dorm.totalPersonDays > 0 ? dorm.electricityCost / dorm.totalPersonDays : 0;
    dormRows.push([
      dorm.dormName,
      dorm.waterCost,
      dorm.electricityCost,
      dorm.totalCost,
      dorm.totalPersonDays,
      Number(waterPerDay.toFixed(4)),
      Number(elecPerDay.toFixed(4)),
      dorm.shares.length
    ]);
  });

  // Totals for dorm sheet
  dormRows.push([
    "合计",
    summary.totalWaterCost,
    summary.totalElectricityCost,
    summary.totalCost,
    totalDays,
    "",
    "",
    summary.dormResults.reduce((acc, d) => acc + d.shares.length, 0)
  ]);

  const wsDorm = XLSX.utils.aoa_to_sheet(dormRows);
  wsDorm['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }
  ];
  XLSX.utils.book_append_sheet(wb, wsDorm, "宿舍公摊统计");

  // --- SHEET 3: 员工宿位台账 ---
  const empRows: any[][] = [];
  empRows.push(["公司员工在宿台账全表"]);
  empRows.push([`更新日期: ${new Date().toLocaleDateString()}`]);
  empRows.push([]);
  empRows.push([
    "员工姓名",
    "分配宿舍",
    "联系电话",
    "入住日期",
    "离职/退宿日期",
    "宿位状态"
  ]);

  employees.forEach(emp => {
    const dorm = dormitories.find(d => d.id === emp.dormId);
    empRows.push([
      emp.name,
      dorm ? dorm.name : "未分配",
      emp.phone || "-",
      emp.checkInDate,
      emp.checkOutDate || "在宿",
      emp.checkOutDate ? "已退宿" : "在宿"
    ]);
  });

  const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
  wsEmp['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }
  ];
  XLSX.utils.book_append_sheet(wb, wsEmp, "员工在宿台账");

  // Trigger browser download
  XLSX.writeFile(wb, `宿舍水电公摊报表_${summary.billingPeriod}.xlsx`);
}

/**
 * Downloads a text/JSON file for state backup
 */
export function exportStateAsJSON(state: SystemState): void {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  const dateStr = new Date().toISOString().split('T')[0];
  downloadAnchor.setAttribute("download", `宿舍水电费管理系统数据_${dateStr}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

/**
 * Initial fallback default data for a demo/onboarding experience
 */
export function getInitialDemoState(): SystemState {
  const dormitories: Dormitory[] = [
    { id: "dorm-1", name: "男宿 101", capacity: 4, notes: "1楼东侧" },
    { id: "dorm-2", name: "男宿 102", capacity: 4, notes: "1楼西侧" },
    { id: "dorm-3", name: "女宿 301", capacity: 6, notes: "3楼靠阳台" },
  ];

  const employees: Employee[] = [
    // 男宿 101
    { id: "emp-1", name: "张三", phone: "13800000001", dormId: "dorm-1", checkInDate: "2025-01-10", checkOutDate: null },
    { id: "emp-2", name: "李四", phone: "13800000002", dormId: "dorm-1", checkInDate: "2025-07-15", checkOutDate: "2026-02-10" }, // 跨月中途入住和离职
    { id: "emp-3", name: "王五", phone: "13800000003", dormId: "dorm-1", checkInDate: "2026-01-15", checkOutDate: null }, // 年初中途入住
    { id: "emp-4", name: "吴勇", phone: "13800000004", dormId: "dorm-1", checkInDate: "2025-08-01", checkOutDate: "2025-11-20" }, // 短期入职与离职
    
    // 男宿 102
    { id: "emp-5", name: "赵六", phone: "13911112222", dormId: "dorm-2", checkInDate: "2025-03-15", checkOutDate: null },
    { id: "emp-6", name: "钱七", phone: "13933334444", dormId: "dorm-2", checkInDate: "2025-10-10", checkOutDate: "2026-04-20" }, // 中途入住与离宿
    { id: "emp-7", name: "陈飞", phone: "13955556666", dormId: "dorm-2", checkInDate: "2026-02-01", checkOutDate: null },

    // 女宿 301
    { id: "emp-8", name: "孙丽", phone: "18677778888", dormId: "dorm-3", checkInDate: "2025-04-01", checkOutDate: null },
    { id: "emp-9", name: "周梅", phone: "18688889999", dormId: "dorm-3", checkInDate: "2025-11-05", checkOutDate: "2026-05-15" }, // 跨月中途变动
    { id: "emp-10", name: "郑洁", phone: "18622223333", dormId: "dorm-3", checkInDate: "2026-03-01", checkOutDate: null },
  ];

  const bills: DormBill[] = [];
  
  // 模拟整整一年的水电公摊账单 (2025-07 至 2026-06)
  const months = [
    { period: "2025-07", days: 31, w1: 120, e1: 410, w2: 70, e2: 290, w3: 100, e3: 260 },
    { period: "2025-08", days: 31, w1: 140, e1: 450, w2: 75, e2: 310, w3: 110, e3: 280 },
    { period: "2025-09", days: 30, w1: 130, e1: 420, w2: 80, e2: 300, w3: 105, e3: 270 },
    { period: "2025-10", days: 31, w1: 110, e1: 360, w2: 65, e2: 260, w3: 95,  e3: 240 },
    { period: "2025-11", days: 30, w1: 100, e1: 320, w2: 60, e2: 240, w3: 90,  e3: 220 },
    { period: "2025-12", days: 31, w1: 95,  e1: 340, w2: 58, e2: 250, w3: 85,  e3: 230 },
    { period: "2026-01", days: 31, w1: 105, e1: 350, w2: 62, e2: 255, w3: 88,  e3: 235 },
    { period: "2026-02", days: 28, w1: 90,  e1: 300, w2: 55, e2: 220, w3: 80,  e3: 210 },
    { period: "2026-03", days: 31, w1: 115, e1: 380, w2: 68, e2: 270, w3: 92,  e3: 250 },
    { period: "2026-04", days: 30, w1: 125, e1: 400, w2: 72, e2: 285, w3: 98,  e3: 265 },
    { period: "2026-05", days: 31, w1: 135, e1: 440, w2: 78, e2: 315, w3: 115, e3: 290 },
    { period: "2026-06", days: 30, w1: 150, e1: 480, w2: 85, e2: 340, w3: 120, e3: 310 }
  ];

  months.forEach((m) => {
    const [year, month] = m.period.split("-");
    const startDate = `${year}-${month}-01`;
    const endDate = `${year}-${month}-${String(m.days).padStart(2, '0')}`;

    // 男宿 101
    bills.push({
      id: `bill-d1-${m.period}`,
      dormId: "dorm-1",
      billingPeriod: m.period,
      startDate,
      endDate,
      waterCost: m.w1,
      electricityCost: m.e1
    });

    // 男宿 102
    bills.push({
      id: `bill-d2-${m.period}`,
      dormId: "dorm-2",
      billingPeriod: m.period,
      startDate,
      endDate,
      waterCost: m.w2,
      electricityCost: m.e2
    });

    // 女宿 301
    bills.push({
      id: `bill-d3-${m.period}`,
      dormId: "dorm-3",
      billingPeriod: m.period,
      startDate,
      endDate,
      waterCost: m.w3,
      electricityCost: m.e3
    });
  });

  return {
    dormitories,
    employees,
    bills
  };
}

