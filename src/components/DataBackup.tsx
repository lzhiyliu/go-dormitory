/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { SystemState } from '../types';
import { exportStateAsJSON } from '../utils/calculation';
import { Database, FileUp, FileDown, CheckCircle2, AlertCircle, RefreshCcw } from 'lucide-react';

interface DataBackupProps {
  systemState: SystemState;
  onImportState: (importedState: SystemState) => void;
  onResetState: () => void;
}

export default function DataBackup({
  systemState,
  onImportState,
  onResetState,
}: DataBackupProps) {
  const [dragActive, setDragActive] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    exportStateAsJSON(systemState);
  };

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
    if (file.type !== "application/json" && !file.name.endsWith('.json')) {
      setImportStatus('error');
      setErrorMessage("不支持的文件类型。请上传由本系统导出的 JSON 数据备份文件。");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        
        // Simple validation of the schema
        if (
          !json ||
          typeof json !== 'object' ||
          !Array.isArray(json.dormitories) ||
          !Array.isArray(json.employees) ||
          !Array.isArray(json.bills)
        ) {
          throw new Error("数据格式不匹配。此 JSON 文件不包含有效的宿舍、员工或账单字段。");
        }

        onImportState(json);
        setImportStatus('success');
        setErrorMessage('');
        
        // Clear status after 3 seconds
        setTimeout(() => {
          setImportStatus('idle');
        }, 3000);
      } catch (err: any) {
        setImportStatus('error');
        setErrorMessage(err.message || "无法解析 JSON 文件，文件可能损坏。");
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleReset = () => {
    if (confirm("⚠️ 警告：确定要重置所有系统数据吗？这将清空您录入的所有宿舍、员工以及账单明细！此操作不可逆。建议您在重置前下载并备份您的数据文件。")) {
      onResetState();
      alert("系统数据已被重置回默认演示数据。");
    }
  };

  return (
    <div className="space-y-6">
      {/* Introduction Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex items-start gap-4">
        <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
          <Database className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-800">数据备份与恢复中心</h2>
          <p className="text-xs text-slate-500 mt-1">
            本系统采用<strong>本地先行的单文件保存</strong>模式。您录入的所有修改会自动保存在浏览器的本地缓存中（LocalStorage）。
            此外，您可以随时将完整数据导出为一个单 JSON 文件用于离线存档或迁移。
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              <FileDown className="w-4 h-4 text-emerald-500" />
              数据导出 (备份存档)
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              将系统中当前的<strong>所有宿舍房间、所有入宿员工信息、以及全部历史水电原始账单</strong>打包下载为一个 `.json` 文件。
              您可以将此文件保存在本地安全位置，或发送给其他管理人员加载。
            </p>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100/50 space-y-1.5 font-mono text-[10px] text-slate-600">
              <p>• 当前宿舍总数: {systemState.dormitories.length} 间</p>
              <p>• 登记员工人数: {systemState.employees.length} 人</p>
              <p>• 历史录入账单: {systemState.bills.length} 笔</p>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-50">
            <button
              id="btn-export-backup"
              onClick={handleExport}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer w-full"
            >
              <FileDown className="w-4 h-4" />
              下载本地数据备份文件 (.json)
            </button>
          </div>
        </div>

        {/* Import Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              <FileUp className="w-4 h-4 text-indigo-500" />
              数据导入 (恢复数据)
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              上传之前从本系统导出的 `.json` 备份文件，恢复数据。
              <strong>注意：导入数据会完全替换当前系统中的所有内容，请谨慎操作。</strong>
            </p>

            {/* Drag & Drop Area */}
            <div
              id="drag-drop-area"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileInput}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                dragActive 
                  ? 'border-indigo-500 bg-indigo-50/50' 
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <FileUp className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-xs font-semibold text-indigo-600">点击上传 或 拖拽备份文件到这里</p>
              <p className="text-[10px] text-slate-400 mt-1">仅支持 .json 格式的数据备份文件</p>
            </div>
          </div>

          {/* Import Alerts */}
          {importStatus === 'success' && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-lg flex items-center gap-2 text-xs animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>数据备份导入成功！数据已更新并保存在本地。</span>
            </div>
          )}

          {importStatus === 'error' && (
            <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 rounded-lg flex items-center gap-2 text-xs animate-fadeIn">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>导入失败：{errorMessage}</span>
            </div>
          )}
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-rose-50/50 p-6 rounded-xl border border-rose-100 shadow-xs space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-rose-800 uppercase tracking-wider">⚠️ 危险区域</h3>
          <p className="text-xs text-rose-600 mt-1">
            如果您希望彻底清空自填数据，或者想重置系统恢复到默认的演示假数据，请使用以下操作。
          </p>
        </div>
        <div className="flex justify-start">
          <button
            id="btn-reset-system"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-4 py-2 bg-rose-100 hover:bg-rose-200 text-rose-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer border border-rose-200"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            清空并初始化数据 (恢复默认演示)
          </button>
        </div>
      </div>
    </div>
  );
}
