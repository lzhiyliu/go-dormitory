/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Dormitory {
  id: string;
  name: string;
  capacity?: number;
  notes?: string;
}

export interface Employee {
  id: string;
  name: string;
  phone?: string;
  dormId: string; // The ID of the dormitory they are assigned to
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string | null; // YYYY-MM-DD or null if still staying
}

export interface DormBill {
  id: string;
  dormId: string;
  billingPeriod: string; // YYYY-MM (e.g. "2026-06")
  startDate: string; // YYYY-MM-DD (e.g. "2026-06-01")
  endDate: string; // YYYY-MM-DD (e.g. "2026-06-30")
  waterCost: number; // Total water fee for the period
  electricityCost: number; // Total electricity fee for the period
}

export interface EmployeeShareResult {
  employeeId: string;
  employeeName: string;
  checkInDate: string;
  checkOutDate: string | null;
  daysStayed: number; // Number of days stayed during the billing period
  waterShare: number; // Allocated water cost
  electricityShare: number; // Allocated electricity cost
  totalShare: number; // Total allocated cost
}

export interface DormShareResult {
  dormId: string;
  dormName: string;
  waterCost: number;
  electricityCost: number;
  totalCost: number;
  totalPersonDays: number; // Sum of stayed days for all employees in this dorm during the period
  shares: EmployeeShareResult[];
}

export interface CalculationPeriodSummary {
  billingPeriod: string;
  startDate: string;
  endDate: string;
  totalWaterCost: number;
  totalElectricityCost: number;
  totalCost: number;
  dormResults: DormShareResult[];
}

export interface SystemState {
  dormitories: Dormitory[];
  employees: Employee[];
  bills: DormBill[];
  admins?: AdminAccount[];
}

export interface AdminAccount {
  id: string;
  username: string;
  password?: string;
  name: string;
  role: 'super' | 'admin';
  createdAt?: string;
}


