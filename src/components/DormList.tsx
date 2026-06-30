/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Dormitory, Employee } from '../types';
import { Home, Trash2, Edit3, Plus, AlertTriangle, Save, X, Upload, Download, AlertCircle, FileText, Check } from 'lucide-react';

interface DormListProps {
  dormitories: Dormitory[];
  employees: Employee[];
  onAddDorm: (dorm: Omit<Dormitory, 'id'>) => void;
  onAddDorms?: (dorms: Omit<Dormitory, 'id'>[]) => void;
  onUpdateDorm: (dorm: Dormitory) => void;
  onDeleteDorm: (id: string) => void;
}

export default function DormList({
  dormitories,
  employees,
  onAddDorm,
  onAddDorms,
  onUpdateDorm,
  onDeleteDorm,
}: DormListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // CSV Import States
  const [pasteText, setPasteText] = useState('');
  const [importPreview, setImportPreview] = useState<any[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [importTab, setImportTab] = useState<'upload' | 'paste'>('upload');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  // Form states for adding
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState<number>(4);
  const [notes, setNotes] = useState('');

  // Form states for editing
  const [editName, setEditName] = useState('');
  const [editCapacity, setEditCapacity] = useState<number>(4);
  const [editNotes, setEditNotes] = useState('');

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
        const parsed = parseDormCSV(text, dormitories);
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
      const parsed = parseDormCSV(text, dormitories);
      setImportPreview(parsed);
    } else {
      setImportPreview([]);
    }
  };

  const handleCommitImport = () => {
    if (importPreview.length === 0) return;

    const validDorms = importPreview.filter(p => p.isValid);
    if (validDorms.length === 0) {
      setImportError("无可导入的有效记录，宿舍房间名称不能为空且不能与现有房间重复！");
      return;
    }

    const finalDorms: Omit<Dormitory, 'id'>[] = validDorms.map(dorm => ({
      name: dorm.name.trim(),
      capacity: Number(dorm.capacity) || 4,
      notes: dorm.notes
    }));

    if (onAddDorms) {
      onAddDorms(finalDorms);
    } else {
      finalDorms.forEach(dorm => onAddDorm(dorm));
    }

    setImportSuccessMsg(`成功批量导入 ${finalDorms.length} 间宿舍房间！`);
    setPasteText('');
    setImportPreview([]);
    setTimeout(() => {
      setImportSuccessMsg(null);
      setIsImporting(false);
    }, 2500);
  };

  const downloadCSVTemplate = () => {
    const headers = ['宿舍名称/房号', '核定容纳人数', '备注信息'];
    const rows = [
      ['男宿 103', '4', '配备空调，通风采光好'],
      ['男宿 104', '4', '靠近楼道，安静'],
      ['女宿 302', '6', '高楼层阳台，朝阳']
    ];

    const csvContent = "\ufeff" + [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "宿舍房间导入模板.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddDorm({
      name: name.trim(),
      capacity: Number(capacity) || undefined,
      notes: notes.trim() || undefined,
    });
    setName('');
    setCapacity(4);
    setNotes('');
    setIsAdding(false);
  };

  const startEdit = (dorm: Dormitory) => {
    setEditingId(dorm.id);
    setEditName(dorm.name);
    setEditCapacity(dorm.capacity || 4);
    setEditNotes(dorm.notes || '');
  };

  const handleEditSubmit = (id: string) => {
    if (!editName.trim()) return;
    onUpdateDorm({
      id,
      name: editName.trim(),
      capacity: Number(editCapacity) || undefined,
      notes: editNotes.trim() || undefined,
    });
    setEditingId(null);
  };

  const getDormEmployeeCount = (dormId: string) => {
    return employees.filter(emp => emp.dormId === dormId && !emp.checkOutDate).length;
  };

  return (
    <div className="space-y-6">
      {/* Header and Toggle Button */}
      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Home className="w-5 h-5 text-indigo-500" />
            宿舍房间管理
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">创建、修改或停用公司宿舍房间，查看容纳人数</p>
        </div>
        {!isAdding && !isImporting && (
          <div className="flex flex-wrap gap-2">
            <button
              id="btn-import-dorms-toggle"
              onClick={() => setIsImporting(true)}
              className="flex items-center gap-1.5 px-3 py-2 font-medium text-xs rounded-lg transition-colors border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              从模板导入
            </button>
            <button
              id="btn-add-dorm-toggle"
              onClick={() => setIsAdding(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              新增宿舍
            </button>
          </div>
        )}
      </div>

      {/* CSV Import Panel */}
      {isImporting && (
        <div
          id="panel-csv-import-dorms"
          className="bg-indigo-50/50 p-5 rounded-xl border border-indigo-100/80 space-y-4 animate-fadeIn"
        >
          <div className="flex justify-between items-center border-b border-indigo-100/80 pb-3">
            <div className="flex items-center gap-2">
              <Upload className="w-5 h-5 text-indigo-600" />
              <h3 className="text-sm font-semibold text-indigo-900">批量导入宿舍房间</h3>
            </div>
            <button
              id="btn-close-import-dorms"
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
                <li>第一行为表头，字段顺序：<strong className="text-slate-700">宿舍名称/房号, 核定容纳人数, 备注信息</strong></li>
                <li><strong className="text-rose-500">宿舍名称为必填项</strong>，名称不能重复，否则会自动校验并提示。</li>
                <li><strong>核定容纳人数</strong>须为正整数，如果留空默认按 4 人计算。</li>
              </ul>
            </div>
            <div className="flex flex-col justify-center items-center gap-2 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-4">
              <button
                id="btn-download-dorm-template"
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
              id="tab-dorm-import-upload"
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
              id="tab-dorm-import-paste"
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
              id="csv-dorm-dropzone"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => document.getElementById('csv-dorm-file-input')?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-indigo-500 bg-indigo-100/40 scale-[0.99]'
                  : 'border-indigo-200 bg-white hover:border-indigo-400 hover:bg-slate-50/50'
              }`}
            >
              <input
                id="csv-dorm-file-input"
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
                id="csv-dorm-paste-textarea"
                rows={5}
                value={pasteText}
                onChange={e => handlePasteTextChange(e.target.value)}
                placeholder="例如：&#10;宿舍名称/房号,核定容纳人数,备注信息&#10;男宿 103,4,配备空调空调&#10;女宿 302,6,高楼层阳台朝阳"
                className="w-full p-3 font-mono text-xs bg-white border border-indigo-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          )}

          {/* Preview of dorms */}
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
                      <th className="px-4 py-2">宿舍名称/房号</th>
                      <th className="px-4 py-2">核定容纳人数</th>
                      <th className="px-4 py-2">备注</th>
                      <th className="px-4 py-2">校验结果</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {importPreview.map((item, idx) => {
                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 font-semibold text-slate-800">
                            {item.name ? item.name : <span className="text-rose-500 font-bold">【必填空缺】</span>}
                          </td>
                          <td className="px-4 py-2 text-slate-600 font-mono">{item.capacity} 人</td>
                          <td className="px-4 py-2 text-slate-500">{item.notes || <span className="text-slate-300">-</span>}</td>
                          <td className="px-4 py-2">
                            {item.isValid ? (
                              <span className="text-emerald-600 font-medium">✓ 校验通过</span>
                            ) : (
                              <span className="text-rose-600 font-semibold">✗ {item.errorReason}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 bg-slate-50 p-3 rounded-lg border border-slate-100 mt-2">
                <button
                  id="btn-clear-dorm-preview"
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
                  id="btn-confirm-dorm-import-action"
                  type="button"
                  onClick={handleCommitImport}
                  disabled={importPreview.filter(p => p.isValid).length === 0}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-lg transition-all shadow-sm cursor-pointer"
                >
                  确认批量导入 ({importPreview.filter(p => p.isValid).length} 间)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Dormitory Form */}
      {isAdding && (
        <form
          id="form-add-dorm"
          onSubmit={handleAddSubmit}
          className="bg-indigo-50/50 p-5 rounded-xl border border-indigo-100/80 space-y-4 animate-fadeIn"
        >
          <h3 className="text-xs font-semibold text-indigo-800 uppercase tracking-wider">录入新宿舍信息</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">宿舍名称/房号 <span className="text-rose-500">*</span></label>
              <input
                id="input-dorm-name"
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="例如：男宿 101"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">核定容纳人数 (人)</label>
              <input
                id="input-dorm-capacity"
                type="number"
                min="1"
                value={capacity}
                onChange={e => setCapacity(Number(e.target.value))}
                placeholder="例如：4"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">备注信息</label>
              <input
                id="input-dorm-notes"
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="例如：1楼阳台房、配备空调"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-indigo-100">
            <button
              id="btn-cancel-add-dorm"
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs rounded-lg transition-all cursor-pointer"
            >
              取消
            </button>
            <button
              id="btn-save-dorm"
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition-all cursor-pointer"
            >
              保存
            </button>
          </div>
        </form>
      )}

      {/* Dormitories Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
        {dormitories.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Home className="w-10 h-10 mx-auto text-slate-200 mb-2" />
            <p className="text-xs font-medium">暂无宿舍房间数据</p>
            <p className="text-[10px] mt-1">点击右上角“新增宿舍”按钮创建宿舍</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100">
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">宿舍/房号</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">核定容纳 (人)</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">目前入住 (人在宿)</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500">备注</th>
                  <th className="px-5 py-3 text-xs font-medium text-slate-500 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dormitories.map(dorm => {
                  const isEditing = editingId === dorm.id;
                  const activeCount = getDormEmployeeCount(dorm.id);
                  const isFull = dorm.capacity ? activeCount >= dorm.capacity : false;

                  return (
                    <tr key={dorm.id} className="hover:bg-slate-50/50 transition-colors">
                      {/* Name Column */}
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-800">
                        {isEditing ? (
                          <input
                            id={`input-edit-dorm-name-${dorm.id}`}
                            type="text"
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            className="px-2 py-1 w-40 border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        ) : (
                          <span className="font-semibold">{dorm.name}</span>
                        )}
                      </td>

                      {/* Capacity Column */}
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {isEditing ? (
                          <input
                            id={`input-edit-dorm-capacity-${dorm.id}`}
                            type="number"
                            min="1"
                            value={editCapacity}
                            onChange={e => setEditCapacity(Number(e.target.value))}
                            className="px-2 py-1 w-20 border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        ) : (
                          <span>{dorm.capacity ? `${dorm.capacity} 人` : '未指定'}</span>
                        )}
                      </td>

                      {/* Active Stay Count Column */}
                      <td className="px-5 py-3.5 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full font-medium ${
                            activeCount === 0 
                              ? 'bg-slate-100 text-slate-600' 
                              : isFull 
                                ? 'bg-amber-100 text-amber-800' 
                                : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {activeCount} 人在宿
                          </span>
                          {dorm.capacity && (
                            <span className="text-[10px] text-slate-400">
                              (满员率: {Math.round((activeCount / dorm.capacity) * 100)}%)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Notes Column */}
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {isEditing ? (
                          <input
                            id={`input-edit-dorm-notes-${dorm.id}`}
                            type="text"
                            value={editNotes}
                            onChange={e => setEditNotes(e.target.value)}
                            className="px-2 py-1 w-full border border-slate-200 rounded-md focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        ) : (
                          <span>{dorm.notes || <span className="text-slate-300">-</span>}</span>
                        )}
                      </td>

                      {/* Actions Column */}
                      <td className="px-5 py-3.5 text-xs text-right">
                        {isEditing ? (
                          <div className="flex justify-end gap-2">
                            <button
                              id={`btn-save-edit-dorm-${dorm.id}`}
                              onClick={() => handleEditSubmit(dorm.id)}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                              title="保存"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button
                              id={`btn-cancel-edit-dorm-${dorm.id}`}
                              onClick={() => setEditingId(null)}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="取消"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end items-center gap-2">
                            <button
                              id={`btn-edit-dorm-${dorm.id}`}
                              onClick={() => startEdit(dorm)}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="编辑"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            
                            {deleteWarningId === dorm.id ? (
                              <div className="flex items-center gap-1.5 animate-fadeIn bg-rose-50 border border-rose-100 px-2 py-1 rounded-lg">
                                <span className="text-[10px] text-rose-700 font-medium">确认删除?</span>
                                <button
                                  id={`btn-confirm-delete-dorm-${dorm.id}`}
                                  onClick={() => {
                                    onDeleteDorm(dorm.id);
                                    setDeleteWarningId(null);
                                  }}
                                  className="text-rose-600 hover:text-rose-800 font-bold text-[10px] underline cursor-pointer"
                                >
                                  是
                                </button>
                                <button
                                  id={`btn-cancel-delete-dorm-${dorm.id}`}
                                  onClick={() => setDeleteWarningId(null)}
                                  className="text-slate-500 hover:text-slate-700 text-[10px] underline cursor-pointer"
                                >
                                  否
                                </button>
                              </div>
                            ) : (
                              <button
                                id={`btn-delete-dorm-${dorm.id}`}
                                onClick={() => {
                                  if (activeCount > 0) {
                                    alert(`警告：当前该宿舍有 ${activeCount} 名在宿员工。如直接删除，这些员工将失去关联。建议先调整或退宿员工。`);
                                  }
                                  setDeleteWarningId(dorm.id);
                                }}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                title="删除"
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

      {/* Logic Guideline Box */}
      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex gap-3 text-slate-600">
        <AlertTriangle className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
        <div className="text-[11px] leading-relaxed">
          <p className="font-semibold text-slate-700">📌 宿舍管理及计费机制：</p>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>费用均摊基于<strong>“人·天 (Person-Days)”</strong>进行精准计算，员工在月中任何时间入住或搬离，都会折算对应天数。</li>
            <li>建议为每个房间设定标准限额，以便评估员工宿位空置状态或满员率。</li>
            <li>若要搬迁员工，直接在“员工管理”选项卡修改该员工的“所属宿舍”与入住日期即可。</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function parseDormCSV(csvText: string, existingDorms: Dormitory[]) {
  if (!csvText) return [];
  const lines = csvText.split(/\r?\n/);
  if (lines.length <= 1) return [];

  const parsedRecords = [];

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

    const rawName = cols[0] || '';
    const rawCapacity = cols[1] || '4';
    const rawNotes = cols[2] || '';

    let isValid = true;
    let errorReason = '';

    if (!rawName.trim()) {
      isValid = false;
      errorReason = '宿舍名称不能为空';
    } else if (existingDorms.some(d => d.name.trim().toLowerCase() === rawName.trim().toLowerCase())) {
      isValid = false;
      errorReason = '该宿舍房间已存在';
    }

    const parsedCapacity = Number(rawCapacity);
    if (isNaN(parsedCapacity) || parsedCapacity <= 0) {
      isValid = false;
      errorReason = '核定人数必须是大于0的数字';
    }

    parsedRecords.push({
      name: rawName.trim(),
      capacity: parsedCapacity || 4,
      notes: rawNotes.trim() || undefined,
      isValid,
      errorReason
    });
  }

  return parsedRecords;
}
