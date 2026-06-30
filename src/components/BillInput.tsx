/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Dormitory, DormBill } from '../types';
import { 
  ClipboardList, 
  Save, 
  Calendar, 
  Lightbulb, 
  Droplets, 
  Check, 
  AlertCircle, 
  Upload, 
  Download, 
  FileText, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  AlertTriangle 
} from 'lucide-react';

interface BillInputProps {
  bills: DormBill[];
  dormitories: Dormitory[];
  onSaveBills: (period: string, startDate: string, endDate: string, list: { dormId: string; waterCost: number; electricityCost: number }[]) => void;
  onImportBills?: (bills: DormBill[]) => void;
}

// CSV Parsing helper for DormBills
export function parseBillCSV(
  text: string,
  dormitories: Dormitory[],
  defaultPeriod: string
) {
  const lines = text.split(/\r?\n/);
  if (lines.length <= 1) return [];

  const parsedRecords = [];

  // Determine headers mapping
  const headerLine = lines[0].trim();
  const headers = headerLine.split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));

  let periodIdx = -1;
  let dormIdx = -1;
  let waterIdx = -1;
  let electricityIdx = -1;

  headers.forEach((h, idx) => {
    const headerStr = h.toLowerCase();
    if (headerStr.includes('账期') || headerStr.includes('月份') || headerStr.includes('period') || headerStr.includes('month')) {
      periodIdx = idx;
    } else if (headerStr.includes('宿舍') || headerStr.includes('房号') || headerStr.includes('dorm')) {
      dormIdx = idx;
    } else if (headerStr.includes('水费') || headerStr.includes('water')) {
      waterIdx = idx;
    } else if (headerStr.includes('电费') || headerStr.includes('electricity') || headerStr.includes('elect')) {
      electricityIdx = idx;
    }
  });

  // Fallback to defaults if headers match wasn't precise
  if (dormIdx === -1) dormIdx = 0;
  if (waterIdx === -1) waterIdx = 1;
  if (electricityIdx === -1) electricityIdx = 2;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"' || char === "'") {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        cols.push(current.trim().replace(/^["']|["']$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    cols.push(current.trim().replace(/^["']|["']$/g, ''));

    const rawPeriod = periodIdx !== -1 && cols[periodIdx] ? cols[periodIdx].trim() : defaultPeriod;
    const rawDormName = cols[dormIdx] || '';
    const rawWater = waterIdx !== -1 && cols[waterIdx] ? cols[waterIdx].trim() : '0';
    const rawElectricity = electricityIdx !== -1 && cols[electricityIdx] ? cols[electricityIdx].trim() : '0';

    let isValid = true;
    let errorReason = '';

    // Validate dormitory
    const matchedDorm = dormitories.find(
      d => d.name.trim().toLowerCase() === rawDormName.trim().toLowerCase()
    );

    if (!rawDormName.trim()) {
      isValid = false;
      errorReason = '宿舍名称不能为空';
    } else if (!matchedDorm) {
      isValid = false;
      errorReason = `未找到宿舍 "${rawDormName}"`;
    }

    // Validate period format YYYY-MM
    let period = rawPeriod;
    if (period) {
      period = period.replace(/\//g, '-');
      const periodMatch = period.match(/^(\d{4})-(\d{1,2})$/);
      if (periodMatch) {
        const y = periodMatch[1];
        const m = String(Number(periodMatch[2])).padStart(2, '0');
        period = `${y}-${m}`;
      } else {
        isValid = false;
        errorReason = '账期月份格式不正确（应为 YYYY-MM）';
      }
    } else {
      period = defaultPeriod;
    }

    const water = parseFloat(rawWater);
    if (isNaN(water) || water < 0) {
      isValid = false;
      errorReason = '水费必须是大于或等于0的数字';
    }

    const electricity = parseFloat(rawElectricity);
    if (isNaN(electricity) || electricity < 0) {
      isValid = false;
      errorReason = '电费必须是大于或等于0的数字';
    }

    parsedRecords.push({
      period,
      dormName: rawDormName.trim(),
      dormId: matchedDorm ? matchedDorm.id : '',
      water: isNaN(water) ? 0 : water,
      electricity: isNaN(electricity) ? 0 : electricity,
      isValid,
      errorReason
    });
  }

  return parsedRecords;
}

export default function BillInput({
  bills,
  dormitories,
  onSaveBills,
  onImportBills,
}: BillInputProps) {
  // Current period setup
  const [selectedPeriod, setSelectedPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Local state for the input grid of water/elec values
  const [inputs, setInputs] = useState<Record<string, { water: string; electricity: string }>>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'saving'>('idle');

  // Import States
  const [isImporting, setIsImporting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importPreview, setImportPreview] = useState<any[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [importTab, setImportTab] = useState<'upload' | 'paste'>('upload');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  // When selectedPeriod changes, compute default dates and load existing bill values
  useEffect(() => {
    const [yearStr, monthStr] = selectedPeriod.split('-');
    const year = parseInt(yearStr);
    const month = parseInt(monthStr);

    const defaultStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const defaultEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    // Find any existing bill in this period to get its actual start/end dates
    const existingBills = bills.filter(b => b.billingPeriod === selectedPeriod);
    if (existingBills.length > 0) {
      setStartDate(existingBills[0].startDate);
      setEndDate(existingBills[0].endDate);
    } else {
      setStartDate(defaultStart);
      setEndDate(defaultEnd);
    }

    // Load inputs
    const newInputValues: Record<string, { water: string; electricity: string }> = {};
    dormitories.forEach(dorm => {
      const existingBill = existingBills.find(b => b.dormId === dorm.id);
      newInputValues[dorm.id] = {
        water: existingBill ? String(existingBill.waterCost) : '0',
        electricity: existingBill ? String(existingBill.electricityCost) : '0',
      };
    });
    setInputs(newInputValues);
  }, [selectedPeriod, bills, dormitories]);

  const handlePrevMonth = () => {
    const [yearStr, monthStr] = selectedPeriod.split('-');
    const year = parseInt(yearStr);
    const month = parseInt(monthStr);
    const prevDate = new Date(year, month - 2, 1);
    setSelectedPeriod(`${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [yearStr, monthStr] = selectedPeriod.split('-');
    const year = parseInt(yearStr);
    const month = parseInt(monthStr);
    const nextDate = new Date(year, month, 1);
    setSelectedPeriod(`${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleInputChange = (dormId: string, field: 'water' | 'electricity', value: string) => {
    // Only allow positive numbers or decimals or empty
    if (value !== '' && !/^\d*\.?\d*$/.test(value)) return;
    
    setInputs(prev => ({
      ...prev,
      [dormId]: {
        ...prev[dormId],
        [field]: value
      }
    }));
    if (saveStatus === 'success') {
      setSaveStatus('idle');
    }
  };

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      alert("请选择账期月份以自动计算开始与结束日期！");
      return;
    }

    setSaveStatus('saving');

    const billDataList = dormitories.map(dorm => {
      const input = inputs[dorm.id] || { water: '0', electricity: '0' };
      return {
        dormId: dorm.id,
        waterCost: parseFloat(input.water) || 0,
        electricityCost: parseFloat(input.electricity) || 0,
      };
    });

    onSaveBills(selectedPeriod, startDate, endDate, billDataList);
    
    setSaveStatus('success');
    setTimeout(() => {
      setSaveStatus('idle');
    }, 3000);
  };

  const handleCopyPrevMonth = () => {
    // Find previous month YYYY-MM
    const [y, m] = selectedPeriod.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevPeriodStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const prevBills = bills.filter(b => b.billingPeriod === prevPeriodStr);
    if (prevBills.length === 0) {
      alert(`没有找到上一账期（${prevPeriodStr}）的账单数据可供复制。`);
      return;
    }

    if (confirm(`确定要从上一账期（${prevPeriodStr}）复制水费和电费金额吗？这将覆盖当前输入。`)) {
      setInputs(prev => {
        const copy = { ...prev };
        dormitories.forEach(dorm => {
          const prevBill = prevBills.find(b => b.dormId === dorm.id);
          copy[dorm.id] = {
            water: prevBill ? String(prevBill.waterCost) : '0',
            electricity: prevBill ? String(prevBill.electricityCost) : '0'
          };
        });
        return copy;
      });
      setSaveStatus('idle');
    }
  };

  // CSV Import Event Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (!file) return;
    if (file.type !== "text/csv" && !file.name.endsWith('.csv')) {
      setImportError("请选择 CSV 格式的文件");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        setImportError(null);
        setPasteText(text);
        const parsed = parseBillCSV(text, dormitories, selectedPeriod);
        setImportPreview(parsed);
      }
    };
    reader.onerror = () => {
      setImportError("文件读取失败");
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handlePasteTextChange = (text: string) => {
    setPasteText(text);
    setImportError(null);
    if (text.trim()) {
      const parsed = parseBillCSV(text, dormitories, selectedPeriod);
      setImportPreview(parsed);
    } else {
      setImportPreview([]);
    }
  };

  const handleCommitImport = () => {
    if (importPreview.length === 0) return;

    const validBills = importPreview.filter(p => p.isValid);
    if (validBills.length === 0) {
      setImportError("无可导入的有效记录，请确保宿舍名称匹配正确，金额格式无误！");
      return;
    }

    // Map each valid import record into DormBill
    const mappedBills: DormBill[] = validBills.map((b, idx) => {
      const [yearStr, monthStr] = b.period.split('-');
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      const defaultStart = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const defaultEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      return {
        id: `bill-${Date.now()}-${idx}-${b.dormId}`,
        dormId: b.dormId,
        billingPeriod: b.period,
        startDate: defaultStart,
        endDate: defaultEnd,
        waterCost: b.water,
        electricityCost: b.electricity
      };
    });

    if (onImportBills) {
      onImportBills(mappedBills);
      setImportSuccessMsg(`成功批量导入 ${mappedBills.length} 条账单数据！`);
      setPasteText('');
      setImportPreview([]);
      setTimeout(() => {
        setImportSuccessMsg(null);
        setIsImporting(false);
      }, 2500);
    } else {
      setImportError("系统未就绪，导入接口不可用");
    }
  };

  const downloadCSVTemplate = () => {
    const headers = ['账期月份', '宿舍名称', '水费(元)', '电费(元)'];
    const rows = [
      [selectedPeriod, dormitories[0]?.name || '男宿 103', '150.0', '320.5'],
      [selectedPeriod, dormitories[1]?.name || '男宿 104', '120.0', '280.0'],
      [selectedPeriod, dormitories[2]?.name || '女宿 302', '180.5', '410.0']
    ];

    const csvContent = "\ufeff" + [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "宿舍水电账单导入模板.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportCurrentBillsCSV = () => {
    const headers = ['账期月份', '开始日期', '结束日期', '宿舍名称', '水费(元)', '电费(元)'];
    const rows = dormitories.map(dorm => {
      const input = inputs[dorm.id] || { water: '0', electricity: '0' };
      return [
        selectedPeriod,
        startDate,
        endDate,
        dorm.name,
        input.water || '0',
        input.electricity || '0'
      ];
    });

    const csvContent = "\ufeff" + [
      headers.join(','),
      ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `宿舍公摊账单-${selectedPeriod}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportAllBillsCSV = () => {
    const headers = ['账期月份', '开始日期', '结束日期', '宿舍名称', '水费(元)', '电费(元)'];
    const rows = bills.map(bill => {
      const dorm = dormitories.find(d => d.id === bill.dormId);
      const dormName = dorm ? dorm.name : `未知宿舍(ID:${bill.dormId})`;
      return [
        bill.billingPeriod,
        bill.startDate,
        bill.endDate,
        dormName,
        bill.waterCost,
        bill.electricityCost
      ];
    });

    const csvContent = "\ufeff" + [
      headers.join(','),
      ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `宿舍全部历史账单.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Import Panel Overlay/Card */}
      {isImporting && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-lg space-y-4 animate-fadeIn">
          <div className="flex justify-between items-center pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Upload className="w-4 h-4 text-indigo-500" />
                宿舍账单批量导入 (支持任意历史/当前账期)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                支持导入含有多账期、多宿舍的数据。导入系统后将智能覆盖或新增对应账期下的水电费。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsImporting(false);
                setImportPreview([]);
                setImportError(null);
                setPasteText('');
              }}
              className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setImportTab('upload')}
              className={`pb-2 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                importTab === 'upload' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              CSV 文件拖拽上传
            </button>
            <button
              type="button"
              onClick={() => setImportTab('paste')}
              className={`pb-2 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                importTab === 'paste' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              手动粘贴 CSV 文本
            </button>
          </div>

          {importTab === 'upload' ? (
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer relative ${
                dragActive 
                  ? 'border-indigo-500 bg-indigo-50/20' 
                  : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
              }`}
            >
              <input
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
              <p className="text-xs font-medium text-slate-600">
                将宿舍账单 CSV 文件拖拽到此处，或 <span className="text-indigo-600 hover:underline">点击浏览文件</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                支持标准 UTF-8 编码的 .csv 格式文件
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                rows={5}
                value={pasteText}
                onChange={e => handlePasteTextChange(e.target.value)}
                placeholder="账期月份,宿舍名称,水费(元),电费(元)&#10;2026-02,男宿 103,150.0,320.5&#10;2026-02,男宿 104,120.0,280.0"
                className="w-full p-3 text-xs border border-slate-200 rounded-lg bg-slate-50/30 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
              />
            </div>
          )}

          {/* Error and Success alerts */}
          {importError && (
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg flex items-start gap-2 text-rose-800 text-[11px] animate-fadeIn">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {importSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg flex items-start gap-2 text-emerald-800 text-[11px] animate-fadeIn font-semibold">
              <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{importSuccessMsg}</span>
            </div>
          )}

          {/* Import Preview Table */}
          {importPreview.length > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-700">
                  解析预览 ({importPreview.length} 行数据)：
                </span>
                <span className="text-[10px] text-slate-400">
                  有效数据：{importPreview.filter(p => p.isValid).length} 条 / 无效数据：{importPreview.filter(p => !p.isValid).length} 条
                </span>
              </div>
              <div className="border border-slate-100 rounded-lg overflow-hidden max-h-[180px] overflow-y-auto">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 sticky top-0">
                      <th className="px-3 py-2 font-medium text-slate-500">账期</th>
                      <th className="px-3 py-2 font-medium text-slate-500">宿舍名称</th>
                      <th className="px-3 py-2 font-medium text-slate-500 text-right">水费</th>
                      <th className="px-3 py-2 font-medium text-slate-500 text-right">电费</th>
                      <th className="px-3 py-2 font-medium text-slate-500">解析状态</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {importPreview.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-3 py-1.5 text-slate-600 font-semibold font-mono">{item.period}</td>
                        <td className="px-3 py-1.5 text-slate-800 font-semibold">{item.dormName}</td>
                        <td className="px-3 py-1.5 text-right text-slate-600 font-semibold font-mono">¥ {Number(item.water).toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right text-slate-600 font-semibold font-mono">¥ {Number(item.electricity).toFixed(2)}</td>
                        <td className="px-3 py-1.5">
                          {item.isValid ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 font-bold text-[10px]">
                              ✓ 格式正常
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-bold text-[10px]" title={item.errorReason}>
                              ⚠ {item.errorReason}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-between items-center pt-2">
            <button
              type="button"
              onClick={downloadCSVTemplate}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              下载账单导入 CSV 模板
            </button>
            
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsImporting(false);
                  setImportPreview([]);
                  setImportError(null);
                  setPasteText('');
                }}
                className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={importPreview.filter(p => p.isValid).length === 0}
                onClick={handleCommitImport}
                className={`px-4 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer ${
                  importPreview.filter(p => p.isValid).length === 0
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-indigo-600 hover:bg-indigo-700 shadow-sm'
                }`}
              >
                开始导入
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header and Period Selector Form */}
      <form id="form-bill-setting" onSubmit={handleSaveAll} className="space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
          <div>
            <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-indigo-500" />
              月度原始公摊账单录入
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">选择账期并录入每个宿舍的公摊费用数据（水费/电费）</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Year-Month Picker with Prev & Next buttons */}
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-100 shadow-2xs w-full sm:w-auto justify-between sm:justify-start">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 hover:bg-white rounded-md transition-all cursor-pointer"
                title="切换至上一月"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一月
              </button>
              
              <div className="flex items-center gap-1 px-2 bg-white rounded-md border border-slate-200/50 py-0.5 shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <input
                  id="input-bill-period"
                  type="month"
                  required
                  value={selectedPeriod}
                  onChange={e => setSelectedPeriod(e.target.value)}
                  className="px-1 py-0.5 text-xs focus:outline-none font-bold text-slate-700 bg-transparent"
                />
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 hover:bg-white rounded-md transition-all cursor-pointer"
                title="切换至下一月"
              >
                下一月
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Read-only date ranges derived automatically */}
            <div className="text-xs text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100/80 font-medium w-full sm:w-auto text-center sm:text-left">
              计费开始：<span className="text-slate-800 font-bold font-mono">{startDate}</span>
              <span className="mx-2 text-slate-300">|</span>
              计费结束：<span className="text-slate-800 font-bold font-mono">{endDate}</span>
            </div>
          </div>
        </div>

        {dormitories.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-100 p-12 text-center text-slate-400 shadow-xs">
            <ClipboardList className="w-10 h-10 mx-auto text-slate-200 mb-2" />
            <p className="text-xs font-medium">请先创建宿舍，方可录入账单</p>
            <p className="text-[10px] mt-1">您可以通过前往“宿舍房间管理”选项卡创建第一个房间</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Quick action bar & Import/Export buttons */}
            <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100 shadow-3xs">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-slate-600">
                  当前账期: <strong className="text-slate-800">{selectedPeriod}</strong> (共 <strong className="text-slate-800">{dormitories.length}</strong> 个宿舍)
                </span>
                <button
                  id="btn-copy-prev-bill"
                  type="button"
                  onClick={handleCopyPrevMonth}
                  className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer flex items-center gap-1 border border-indigo-100 hover:border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 px-2.5 py-1 rounded-md"
                >
                  ⚡ 复制上月数据
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsImporting(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600 font-semibold text-xs rounded-lg transition-colors cursor-pointer shadow-3xs"
                >
                  <Upload className="w-3.5 h-3.5 text-indigo-500" />
                  批量导入账单 (CSV)
                </button>

                <button
                  type="button"
                  onClick={exportCurrentBillsCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600 font-semibold text-xs rounded-lg transition-colors cursor-pointer shadow-3xs"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-500" />
                  导出当月账单
                </button>

                <button
                  type="button"
                  onClick={exportAllBillsCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600 font-semibold text-xs rounded-lg transition-colors cursor-pointer shadow-3xs"
                  title="导出所有账期及所有宿舍的全部账单数据"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                  导出历史全部
                </button>
              </div>
            </div>

            {/* Bills Grid / Table */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-100">
                      <th className="px-6 py-3.5 text-xs font-medium text-slate-500">宿舍名称 / 房号</th>
                      <th className="px-6 py-3.5 text-xs font-medium text-slate-500">
                        <span className="flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-blue-500" />
                          本月总水费 (元)
                        </span>
                      </th>
                      <th className="px-6 py-3.5 text-xs font-medium text-slate-500">
                        <span className="flex items-center gap-1">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                          本月总电费 (元)
                        </span>
                      </th>
                      <th className="px-6 py-3.5 text-xs font-medium text-slate-500">本月公摊总计</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {dormitories.map(dorm => {
                      const input = inputs[dorm.id] || { water: '0', electricity: '0' };
                      const total = (parseFloat(input.water) || 0) + (parseFloat(input.electricity) || 0);

                      return (
                        <tr key={dorm.id} className="hover:bg-slate-50/30 transition-colors">
                          <td className="px-6 py-4 font-semibold text-slate-800">
                            {dorm.name}
                            {dorm.notes && <p className="text-[10px] font-normal text-slate-400 mt-0.5">{dorm.notes}</p>}
                          </td>
                          <td className="px-6 py-4">
                            <div className="relative rounded-md shadow-xs max-w-[180px]">
                              <input
                                id={`input-water-bill-${dorm.id}`}
                                type="text"
                                value={input.water}
                                onChange={e => handleInputChange(dorm.id, 'water', e.target.value)}
                                className="w-full pl-6 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-right font-medium text-slate-700 font-mono"
                              />
                              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                                <span className="text-[10px] text-slate-400 font-bold">¥</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="relative rounded-md shadow-xs max-w-[180px]">
                              <input
                                id={`input-electricity-bill-${dorm.id}`}
                                type="text"
                                value={input.electricity}
                                onChange={e => handleInputChange(dorm.id, 'electricity', e.target.value)}
                                className="w-full pl-6 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-right font-medium text-slate-700 font-mono"
                              />
                              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                                <span className="text-[10px] text-slate-400 font-bold">¥</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-800 font-semibold text-xs font-mono">
                            ¥ {total.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex justify-end items-center gap-3 bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
              {saveStatus === 'success' && (
                <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium mr-2 animate-fadeIn">
                  <Check className="w-4 h-4" />
                  账单数据已成功保存！
                </span>
              )}
              {saveStatus === 'saving' && (
                <span className="text-xs text-slate-400 mr-2">
                  正在保存中...
                </span>
              )}
              <button
                id="btn-save-all-bills"
                type="submit"
                className="flex items-center gap-1.5 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                保存全部账单
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Mini tip section */}
      <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 flex gap-3 text-amber-900">
        <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-[11px] leading-relaxed text-amber-800">
          <p className="font-semibold">⚠️ 温馨提示：</p>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>计费起止日期根据所选月份自动计算生成。这与计算员工在宿的天数密切相关，确保水电费能够得到绝对公平、无漏洞的分摊。</li>
            <li>您可以使用 <strong>批量导入账单</strong> 功能快速从 Excel 或 WPS 软件导出的 CSV 录入公摊金额，系统将智能匹配名称和年份月份。</li>
            <li>若某个宿舍在当期没有任何水费、电费产生，请保持 <strong>0</strong> 即可。</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

