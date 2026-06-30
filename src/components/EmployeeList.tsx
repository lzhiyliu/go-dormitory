/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Employee, Dormitory } from '../types';
import { Users, Trash2, Edit3, Plus, Save, X, UserMinus, CheckCircle, HelpCircle, Upload, Download, AlertCircle, FileText, Check } from 'lucide-react';

interface EmployeeListProps {
  employees: Employee[];
  dormitories: Dormitory[];
  onAddEmployee: (emp: Omit<Employee, 'id'>) => void;
  onAddEmployees?: (emps: Omit<Employee, 'id'>[]) => void;
  onUpdateEmployee: (emp: Employee) => void;
  onDeleteEmployee: (id: string) => void;
}

export default function EmployeeList({
  employees,
  dormitories,
  onAddEmployee,
  onAddEmployees,
  onUpdateEmployee,
  onDeleteEmployee,
}: EmployeeListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // CSV Import States
  const [pasteText, setPasteText] = useState('');
  const [importPreview, setImportPreview] = useState<any[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [defaultImportDormId, setDefaultImportDormId] = useState(() => dormitories[0]?.id || '');
  const [importTab, setImportTab] = useState<'upload' | 'paste'>('upload');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  // Filters
  const [filterDorm, setFilterDorm] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dormId, setDormId] = useState('');
  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [checkOutDate, setCheckOutDate] = useState<string>('');

  // Edit form states
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDormId, setEditDormId] = useState('');
  const [editCheckInDate, setEditCheckInDate] = useState('');
  const [editCheckOutDate, setEditCheckOutDate] = useState('');

  const [deleteWarningId, setDeleteWarningId] = useState<string | null>(null);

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
        const parsed = parseCSV(text, dormitories);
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
      const parsed = parseCSV(text, dormitories);
      setImportPreview(parsed);
    } else {
      setImportPreview([]);
    }
  };

  const handleCommitImport = () => {
    if (importPreview.length === 0) return;

    const validEmps = importPreview.filter(p => p.name.trim() !== '');
    if (validEmps.length === 0) {
      setImportError("无可导入的有效记录，职工姓名不能为空！");
      return;
    }

    const finalEmps: Omit<Employee, 'id'>[] = validEmps.map(emp => {
      const dormId = emp.dormId === 'none' ? defaultImportDormId : emp.dormId;
      return {
        name: emp.name.trim(),
        phone: emp.phone,
        dormId,
        checkInDate: emp.checkInDate,
        checkOutDate: emp.checkOutDate
      };
    });

    if (onAddEmployees) {
      onAddEmployees(finalEmps);
    } else {
      finalEmps.forEach(emp => onAddEmployee(emp));
    }

    setImportSuccessMsg(`成功批量导入 ${finalEmps.length} 名职工！`);
    setPasteText('');
    setImportPreview([]);
    setTimeout(() => {
      setImportSuccessMsg(null);
      setIsImporting(false);
    }, 2500);
  };

  const downloadCSVTemplate = () => {
    const headers = ['姓名', '电话', '宿舍名称', '入住日期', '退宿日期'];
    const sampleDorm1 = dormitories[0]?.name || '男宿 101';
    const sampleDorm2 = dormitories[1]?.name || '男宿 102';
    const sampleDorm3 = dormitories[2]?.name || '女宿 301';
    
    const rows = [
      ['张小明', '13800000001', sampleDorm1, '2026-06-01', ''],
      ['李美丽', '13800000002', sampleDorm3, '2026-06-10', ''],
      ['王大锤', '13800000003', sampleDorm2, '2026-05-01', '2026-06-15']
    ];

    const csvContent = "\ufeff" + [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "宿舍员工导入模板.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Set default dorm selection when opening add form
  const handleOpenAdd = () => {
    if (dormitories.length > 0 && !dormId) {
      setDormId(dormitories[0].id);
    }
    setIsAdding(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dormId) return;

    if (checkOutDate && new Date(checkOutDate) < new Date(checkInDate)) {
      alert("错误：退宿日期不能早于入住日期！");
      return;
    }

    onAddEmployee({
      name: name.trim(),
      phone: phone.trim() || undefined,
      dormId,
      checkInDate,
      checkOutDate: checkOutDate ? checkOutDate : null,
    });

    setName('');
    setPhone('');
    setCheckOutDate('');
    setIsAdding(false);
  };

  const startEdit = (emp: Employee) => {
    setEditingId(emp.id);
    setEditName(emp.name);
    setEditPhone(emp.phone || '');
    setEditDormId(emp.dormId);
    setEditCheckInDate(emp.checkInDate);
    setEditCheckOutDate(emp.checkOutDate || '');
  };

  const handleEditSubmit = (id: string) => {
    if (!editName.trim() || !editDormId) return;

    if (editCheckOutDate && new Date(editCheckOutDate) < new Date(editCheckInDate)) {
      alert("错误：退宿日期不能早于入住日期！");
      return;
    }

    onUpdateEmployee({
      id,
      name: editName.trim(),
      phone: editPhone.trim() || undefined,
      dormId: editDormId,
      checkInDate: editCheckInDate,
      checkOutDate: editCheckOutDate ? editCheckOutDate : null,
    });

    setEditingId(null);
  };

  // Quick check-out trigger
  const handleQuickCheckOut = (emp: Employee) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const checkOutStr = prompt(`请输入员工【${emp.name}】的退宿日期 (格式: YYYY-MM-DD):`, todayStr);
    
    if (checkOutStr === null) return; // cancelled
    
    if (checkOutStr) {
      // Validate format YYYY-MM-DD roughly
      if (!/^\d{4}-\d{2}-\d{2}$/.test(checkOutStr)) {
        alert("格式错误！请输入合法的 YYYY-MM-DD 格式，例如 2026-06-30");
        return;
      }
      if (new Date(checkOutStr) < new Date(emp.checkInDate)) {
        alert("错误：退宿日期不能早于入住日期！");
        return;
      }
      onUpdateEmployee({
        ...emp,
        checkOutDate: checkOutStr,
      });
    }
  };

  // Quick reactivate trigger (clear check-out)
  const handleQuickReactivate = (emp: Employee) => {
    if (confirm(`确定要重新将【${emp.name}】的状态恢复为“在宿”吗？将清除退宿日期。`)) {
      onUpdateEmployee({
        ...emp,
        checkOutDate: null,
      });
    }
  };

  // Filter employees list
  const filteredEmployees = employees.filter(emp => {
    // Dorm filter
    if (filterDorm !== 'all' && emp.dormId !== filterDorm) return false;

    // Status filter
    const isActive = emp.checkOutDate === null;
    if (filterStatus === 'active' && !isActive) return false;
    if (filterStatus === 'inactive' && isActive) return false;

    // Search query filter (name or phone)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesName = emp.name.toLowerCase().includes(q);
      const matchesPhone = emp.phone ? emp.phone.includes(q) : false;
      const dorm = dormitories.find(d => d.id === emp.dormId);
      const matchesDorm = dorm ? dorm.name.toLowerCase().includes(q) : false;
      return matchesName || matchesPhone || matchesDorm;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" />
            员工宿位管理
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">登记员工入住、修改或办理退宿，追踪历史流转记录</p>
        </div>
        {!isAdding && !isImporting && (
          <div className="flex flex-wrap gap-2">
            <button
              id="btn-import-employees-toggle"
              onClick={() => {
                if (dormitories.length > 0 && !defaultImportDormId) {
                  setDefaultImportDormId(dormitories[0].id);
                }
                setIsImporting(true);
              }}
              disabled={dormitories.length === 0}
              className={`flex items-center gap-1.5 px-3 py-2 font-medium text-xs rounded-lg transition-colors border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed`}
            >
              <Upload className="w-3.5 h-3.5" />
              从模板导入
            </button>
            <button
              id="btn-add-employee-toggle"
              onClick={handleOpenAdd}
              disabled={dormitories.length === 0}
              className={`flex items-center gap-1.5 px-4 py-2 font-medium text-xs rounded-lg transition-colors cursor-pointer ${
                dormitories.length === 0
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              <Plus className="w-4 h-4" />
              办理入住登记
            </button>
          </div>
        )}
      </div>

      {dormitories.length === 0 && (
        <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl flex gap-2.5 text-amber-800 animate-fadeIn text-xs">
          <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">无法办理登记：请先创建宿舍</p>
            <p className="text-[10px] text-amber-700 mt-0.5">系统中没有可用宿舍。请先前往第一项“宿舍房间管理”中至少创建一个房间，然后再返回办理员工入住。</p>
          </div>
        </div>
      )}

      {/* CSV Import Panel */}
      {isImporting && (
        <div
          id="panel-csv-import"
          className="bg-indigo-50/50 p-5 rounded-xl border border-indigo-100/80 space-y-4 animate-fadeIn"
        >
          <div className="flex justify-between items-center border-b border-indigo-100/80 pb-3">
            <div className="flex items-center gap-2">
              <Upload className="w-5 h-5 text-indigo-600" />
              <h3 className="text-sm font-semibold text-indigo-900">批量导入职工名单</h3>
            </div>
            <button
              id="btn-close-import"
              type="button"
              onClick={() => {
                setIsImporting(false);
                setPasteText('');
                setImportPreview([]);
                setImportError(null);
              }}
              className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Success message banner */}
          {importSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2 animate-bounce">
              <Check className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="font-semibold">{importSuccessMsg}</span>
            </div>
          )}

          {/* Guide and Download Template */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-4 rounded-lg border border-slate-100 shadow-2xs">
            <div className="md:col-span-2 space-y-2 text-xs text-slate-600">
              <p className="font-semibold text-slate-800 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-indigo-500" />
                CSV 格式说明与填报规范：
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-500 text-[11px] leading-relaxed">
                <li>第一行为表头，字段顺序：<strong className="text-slate-700">姓名, 电话, 宿舍名称, 入住日期, 退宿日期</strong></li>
                <li><strong className="text-rose-500">职工姓名为必填项</strong>，多名职工姓名不能重复；电话和宿舍名称选填。</li>
                <li><strong>宿舍名称</strong>须与系统中“宿舍房间管理”中的名称（如“男宿 101”）完全一致才能自动匹配。如果不匹配或留空，可在下方设置默认宿舍。</li>
                <li><strong>日期格式</strong>建议为：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-600">YYYY-MM-DD</code>（如 2026-06-30），留空默认今天。</li>
              </ul>
            </div>
            <div className="flex flex-col justify-center items-center gap-2 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-4">
              <button
                id="btn-download-template"
                type="button"
                onClick={downloadCSVTemplate}
                className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs rounded-lg transition-all border border-indigo-100 shadow-2xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                下载官方 CSV 模板
              </button>
              <p className="text-[10px] text-slate-400">支持 Excel / WPS / 文本编辑器编辑</p>
            </div>
          </div>

          {/* Import tabs */}
          <div className="flex border-b border-indigo-100/50">
            <button
              id="tab-import-upload"
              type="button"
              onClick={() => setImportTab('upload')}
              className={`px-4 py-2 font-semibold text-xs border-b-2 transition-all cursor-pointer ${
                importTab === 'upload'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              CSV 文件拖拽上传
            </button>
            <button
              id="tab-import-paste"
              type="button"
              onClick={() => setImportTab('paste')}
              className={`px-4 py-2 font-semibold text-xs border-b-2 transition-all cursor-pointer ${
                importTab === 'paste'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              手动粘贴 CSV 文本
            </button>
          </div>

          {/* Error Message */}
          {importError && (
            <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{importError}</span>
            </div>
          )}

          {/* Tab content */}
          {importTab === 'upload' ? (
            <div
              id="csv-dropzone"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => document.getElementById('csv-file-input')?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-indigo-500 bg-indigo-100/40 scale-[0.99]'
                  : 'border-indigo-200 bg-white hover:border-indigo-400 hover:bg-slate-50/50'
              }`}
            >
              <input
                id="csv-file-input"
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <Upload className="w-8 h-8 text-indigo-400 mx-auto mb-2 animate-pulse" />
              <p className="text-xs font-semibold text-slate-700">拖拽 CSV 文件到此处，或点击浏览本地文件</p>
              <p className="text-[10px] text-slate-400 mt-1">仅支持 .csv 格式，建议 UTF-8 编码</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">粘贴 CSV 文本内容 (含首代表头)：</label>
              <textarea
                id="csv-paste-textarea"
                rows={5}
                value={pasteText}
                onChange={e => handlePasteTextChange(e.target.value)}
                placeholder="例如：&#10;姓名,电话,宿舍名称,入住日期,退宿日期&#10;张小明,13800000001,男宿 101,2026-06-01,&#10;李美丽,13800000002,女宿 301,2026-06-10,"
                className="w-full p-3 font-mono text-xs bg-white border border-indigo-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          )}

          {/* Preview of employees */}
          {importPreview.length > 0 && (
            <div className="space-y-3 animate-fadeIn">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <FileText className="w-4 h-4 text-indigo-500" />
                  待导入解析预览 (共 {importPreview.length} 条记录)
                </span>
                <span className="text-[10px] text-slate-400">请仔细核对，下方可一键导入</span>
              </div>
              <div className="bg-white rounded-lg border border-slate-100 overflow-hidden shadow-2xs max-h-60 overflow-y-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                      <th className="px-4 py-2">姓名</th>
                      <th className="px-4 py-2">电话</th>
                      <th className="px-4 py-2">宿舍匹配</th>
                      <th className="px-4 py-2">入住日期</th>
                      <th className="px-4 py-2">退宿日期</th>
                      <th className="px-4 py-2">校验结果</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {importPreview.map((item, idx) => {
                      const matchedDorm = dormitories.find(d => d.id === item.dormId);
                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 font-semibold text-slate-800">
                            {item.name ? item.name : <span className="text-rose-500 font-bold">【必填空缺】</span>}
                          </td>
                          <td className="px-4 py-2 text-slate-500 font-mono">{item.phone || '-'}</td>
                          <td className="px-4 py-2">
                            {item.dormId !== 'none' && matchedDorm ? (
                              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded text-[10px] font-medium border border-emerald-100">
                                <span className="w-1 h-1 bg-emerald-500 rounded-full"></span>
                                {matchedDorm.name}
                              </span>
                            ) : item.dormNameInput ? (
                              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded text-[10px] font-medium border border-amber-100" title="该宿舍在系统未找到，将使用默认宿舍导入">
                                <span className="w-1 h-1 bg-amber-400 rounded-full"></span>
                                未匹配: "{item.dormNameInput}"
                              </span>
                            ) : (
                              <span className="text-slate-400">未填 (将使用默认宿舍)</span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-slate-600 font-mono">{item.checkInDate}</td>
                          <td className="px-4 py-2 text-slate-500 font-mono">{item.checkOutDate || <span className="text-slate-300">-</span>}</td>
                          <td className="px-4 py-2">
                            {item.isValid ? (
                              <span className="text-emerald-600 font-medium">✓ 校验通过</span>
                            ) : (
                              <span className="text-rose-600 font-semibold" title={item.errorReason}>✗ {item.errorReason}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Default Dorm Selection & Actions */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50 p-3 rounded-lg border border-slate-100 mt-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 shrink-0">
                    若宿舍未填或未匹配，默认分配到:
                  </label>
                  <select
                    id="select-import-default-dorm"
                    value={defaultImportDormId}
                    onChange={e => setDefaultImportDormId(e.target.value)}
                    className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {dormitories.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2 w-full sm:w-auto justify-end">
                  <button
                    id="btn-clear-preview"
                    type="button"
                    onClick={() => {
                      setPasteText('');
                      setImportPreview([]);
                      setImportError(null);
                    }}
                    className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs rounded-lg transition-all cursor-pointer"
                  >
                    清空数据
                  </button>
                  <button
                    id="btn-confirm-import-action"
                    type="button"
                    onClick={handleCommitImport}
                    disabled={importPreview.filter(p => p.isValid).length === 0}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-lg transition-all shadow-sm cursor-pointer"
                  >
                    确认批量导入 ({importPreview.filter(p => p.isValid).length} 人)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Employee Form */}
      {isAdding && (
        <form
          id="form-add-employee"
          onSubmit={handleAddSubmit}
          className="bg-indigo-50/50 p-5 rounded-xl border border-indigo-100/80 space-y-4 animate-fadeIn"
        >
          <h3 className="text-xs font-semibold text-indigo-800 uppercase tracking-wider">办理员工入住登记表</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">员工姓名 <span className="text-rose-500">*</span></label>
              <input
                id="input-employee-name"
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="例如：王小明"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">联系电话</label>
              <input
                id="input-employee-phone"
                type="text"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="例如：13812345678"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">入住宿舍 <span className="text-rose-500">*</span></label>
              <select
                id="select-employee-dorm"
                required
                value={dormId}
                onChange={e => setDormId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                {dormitories.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">入住日期 <span className="text-rose-500">*</span></label>
              <input
                id="input-employee-checkin"
                type="date"
                required
                value={checkInDate}
                onChange={e => setCheckInDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">退宿/离职日期 (可选)</label>
              <input
                id="input-employee-checkout"
                type="date"
                value={checkOutDate}
                onChange={e => setCheckOutDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-indigo-100">
            <button
              id="btn-cancel-add-employee"
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs rounded-lg transition-all cursor-pointer"
            >
              取消
            </button>
            <button
              id="btn-save-employee"
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition-all cursor-pointer"
            >
              确认办理
            </button>
          </div>
        </form>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">筛选宿舍</label>
          <select
            id="filter-employee-dorm"
            value={filterDorm}
            onChange={e => setFilterDorm(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
          >
            <option value="all">全部宿舍</option>
            {dormitories.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">住宿状态</label>
          <select
            id="filter-employee-status"
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
          >
            <option value="all">全部状态</option>
            <option value="active">正常在宿 (未退宿)</option>
            <option value="inactive">已退宿 (离职/迁出)</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">搜索姓名/电话/宿舍</label>
          <input
            id="search-employee-query"
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="输入员工姓名、电话等关键词搜索..."
            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
          />
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
        {filteredEmployees.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="w-10 h-10 mx-auto text-slate-200 mb-2" />
            <p className="text-xs font-medium">未搜索或筛选到匹配员工</p>
            <p className="text-[10px] mt-1">您可以更改筛选条件，或在右上角办理新入住</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100">
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">员工姓名</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">所分宿舍</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">入住日期</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">退宿日期</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">在宿状态</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEmployees.map(emp => {
                  const isEditing = editingId === emp.id;
                  const dorm = dormitories.find(d => d.id === emp.dormId);
                  const isActive = emp.checkOutDate === null;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors">
                      {/* Name Column */}
                      <td className="px-5 py-3.5 text-slate-800">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              id={`input-edit-emp-name-${emp.id}`}
                              type="text"
                              value={editName}
                              onChange={e => setEditName(e.target.value)}
                              className="px-2 py-0.5 border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none font-medium w-32"
                            />
                            <input
                              id={`input-edit-emp-phone-${emp.id}`}
                              type="text"
                              value={editPhone}
                              onChange={e => setEditPhone(e.target.value)}
                              placeholder="电话"
                              className="px-2 py-0.5 text-[10px] border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none w-32 block text-slate-500"
                            />
                          </div>
                        ) : (
                          <div>
                            <p className="font-semibold text-slate-800 text-xs">{emp.name}</p>
                            {emp.phone && <p className="text-[10px] text-slate-400">{emp.phone}</p>}
                          </div>
                        )}
                      </td>

                      {/* Dorm Column */}
                      <td className="px-5 py-3.5 text-slate-600 font-medium">
                        {isEditing ? (
                          <select
                            id={`select-edit-emp-dorm-${emp.id}`}
                            value={editDormId}
                            onChange={e => setEditDormId(e.target.value)}
                            className="px-2 py-1 border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          >
                            {dormitories.map(d => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px]">{dorm ? dorm.name : '未分配'}</span>
                        )}
                      </td>

                      {/* Check In Date Column */}
                      <td className="px-5 py-3.5 text-slate-500">
                        {isEditing ? (
                          <input
                            id={`input-edit-emp-checkin-${emp.id}`}
                            type="date"
                            value={editCheckInDate}
                            onChange={e => setEditCheckInDate(e.target.value)}
                            className="px-2 py-0.5 border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        ) : (
                          <span>{emp.checkInDate}</span>
                        )}
                      </td>

                      {/* Check Out Date Column */}
                      <td className="px-5 py-3.5 text-slate-500">
                        {isEditing ? (
                          <input
                            id={`input-edit-emp-checkout-${emp.id}`}
                            type="date"
                            value={editCheckOutDate}
                            onChange={e => setEditCheckOutDate(e.target.value)}
                            placeholder="留空为继续入住"
                            className="px-2 py-0.5 border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        ) : (
                          <span>{emp.checkOutDate || <span className="text-slate-300">-</span>}</span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="px-5 py-3.5">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 font-medium px-2 py-0.5 rounded-full border border-emerald-100">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                            正常入住中
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-slate-50 text-slate-500 font-medium px-2 py-0.5 rounded-full border border-slate-200">
                            <span className="w-1.5 h-1.5 bg-slate-400 rounded-full"></span>
                            已办理退宿
                          </span>
                        )}
                      </td>

                      {/* Actions Column */}
                      <td className="px-5 py-3.5 text-right">
                        {isEditing ? (
                          <div className="flex justify-end gap-2">
                            <button
                              id={`btn-save-edit-emp-${emp.id}`}
                              onClick={() => handleEditSubmit(emp.id)}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                              title="保存"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button
                              id={`btn-cancel-edit-emp-${emp.id}`}
                              onClick={() => setEditingId(null)}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="取消"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end items-center gap-2">
                            {isActive ? (
                              <button
                                id={`btn-quick-checkout-emp-${emp.id}`}
                                onClick={() => handleQuickCheckOut(emp)}
                                className="p-1 text-amber-600 hover:bg-amber-50 rounded-md transition-colors cursor-pointer flex items-center gap-0.5"
                                title="办理退宿"
                              >
                                <UserMinus className="w-4 h-4" />
                                <span className="text-[10px] font-medium hidden sm:inline">退宿</span>
                              </button>
                            ) : (
                              <button
                                id={`btn-quick-reactivate-emp-${emp.id}`}
                                onClick={() => handleQuickReactivate(emp)}
                                className="p-1 text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors cursor-pointer flex items-center gap-0.5"
                                title="恢复入住"
                              >
                                <CheckCircle className="w-4 h-4" />
                                <span className="text-[10px] font-medium hidden sm:inline">恢复</span>
                              </button>
                            )}

                            <button
                              id={`btn-edit-emp-${emp.id}`}
                              onClick={() => startEdit(emp)}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="编辑"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            {deleteWarningId === emp.id ? (
                              <div className="flex items-center gap-1.5 animate-fadeIn bg-rose-50 border border-rose-100 px-2 py-1 rounded-lg text-[10px]">
                                <span className="text-rose-700 font-medium">删除?</span>
                                <button
                                  id={`btn-confirm-delete-emp-${emp.id}`}
                                  onClick={() => {
                                    onDeleteEmployee(emp.id);
                                    setDeleteWarningId(null);
                                  }}
                                  className="text-rose-600 hover:text-rose-800 font-bold underline cursor-pointer"
                                >
                                  是
                                </button>
                                <button
                                  id={`btn-cancel-delete-emp-${emp.id}`}
                                  onClick={() => setDeleteWarningId(null)}
                                  className="text-slate-500 hover:text-slate-700 underline cursor-pointer"
                                >
                                  否
                                </button>
                              </div>
                            ) : (
                              <button
                                id={`btn-delete-emp-${emp.id}`}
                                onClick={() => setDeleteWarningId(emp.id)}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                title="彻底删除档案"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function parseCSV(csvText: string, dormitories: Dormitory[]) {
  if (!csvText) return [];
  const lines = csvText.split(/\r?\n/);
  if (lines.length <= 1) return [];

  const parsedRecords = [];
  const today = new Date().toISOString().split('T')[0];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue; // skip empty lines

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

    const rawName = cols[0] || '';
    const rawPhone = cols[1] || '';
    const rawDormName = cols[2] || '';
    const rawCheckIn = cols[3] || '';
    const rawCheckOut = cols[4] || '';

    let isValid = true;
    let errorReason = '';

    if (!rawName.trim()) {
      isValid = false;
      errorReason = '员工姓名不能为空';
    }

    // Match dorm
    let dormId = 'none';
    if (rawDormName.trim()) {
      const matchedDorm = dormitories.find(d => d.name.trim().toLowerCase() === rawDormName.trim().toLowerCase());
      if (matchedDorm) {
        dormId = matchedDorm.id;
      }
    }

    // Dates check
    let checkInDate = rawCheckIn.trim();
    if (!checkInDate) {
      checkInDate = today;
    } else {
      const dateRegex = /^(\d{4})[-/](\d{2})[-/](\d{2})$/;
      const match = checkInDate.match(dateRegex);
      if (match) {
        checkInDate = `${match[1]}-${match[2]}-${match[3]}`;
      } else {
        isValid = false;
        errorReason = '入住日期格式错误 (须为 YYYY-MM-DD)';
      }
    }

    let checkOutDate = rawCheckOut.trim() || null;
    if (checkOutDate) {
      const dateRegex = /^(\d{4})[-/](\d{2})[-/](\d{2})$/;
      const match = checkOutDate.match(dateRegex);
      if (match) {
        checkOutDate = `${match[1]}-${match[2]}-${match[3]}`;
        if (new Date(checkOutDate) < new Date(checkInDate)) {
          isValid = false;
          errorReason = '退宿日期不能早于入住日期';
        }
      } else {
        isValid = false;
        errorReason = '退宿日期格式错误 (须为 YYYY-MM-DD)';
      }
    }

    parsedRecords.push({
      name: rawName.trim(),
      phone: rawPhone.trim() || undefined,
      dormId,
      dormNameInput: rawDormName.trim(),
      checkInDate,
      checkOutDate,
      isValid,
      errorReason
    });
  }

  return parsedRecords;
}
