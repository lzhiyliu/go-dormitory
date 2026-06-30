/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { AdminAccount } from '../types';
import { 
  Shield, 
  UserPlus, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  KeyRound, 
  Search, 
  ShieldCheck, 
  AlertTriangle, 
  Eye, 
  EyeOff,
  UserCheck
} from 'lucide-react';

interface AdminListProps {
  admins: AdminAccount[];
  currentUser: string;
  onAddAdmin: (admin: Omit<AdminAccount, 'id'>) => void;
  onUpdateAdmin: (admin: AdminAccount) => void;
  onDeleteAdmin: (id: string) => void;
}

export default function AdminList({
  admins = [],
  currentUser,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
}: AdminListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

  // Add form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'super' | 'admin'>('admin');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Edit form state
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'super' | 'admin'>('admin');
  const [editErrorMsg, setEditErrorMsg] = useState<string | null>(null);

  // Filter and Query administrators
  const filteredAdmins = useMemo(() => {
    return admins.filter(admin => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        admin.username.toLowerCase().includes(q) ||
        admin.name.toLowerCase().includes(q) ||
        admin.role.toLowerCase().includes(q)
      );
    });
  }, [admins, searchQuery]);

  const handleTogglePassword = (id: string) => {
    setShowPasswords(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUsername = username.trim();
    const cleanName = name.trim();

    if (!cleanUsername || !password || !cleanName) {
      setErrorMsg('请填写所有必填字段');
      return;
    }

    // Check duplicate username
    const exists = admins.some(a => a.username.toLowerCase() === cleanUsername.toLowerCase());
    if (exists) {
      setErrorMsg(`用户名 "${cleanUsername}" 已被占用，请更换`);
      return;
    }

    onAddAdmin({
      username: cleanUsername,
      password: password,
      name: cleanName,
      role,
      createdAt: new Date().toISOString().split('T')[0]
    });

    // Reset Form
    setUsername('');
    setPassword('');
    setName('');
    setRole('admin');
    setIsAdding(false);
  };

  const startEdit = (admin: AdminAccount) => {
    setEditingId(admin.id);
    setEditUsername(admin.username);
    setEditPassword(admin.password || '');
    setEditName(admin.name);
    setEditRole(admin.role);
    setEditErrorMsg(null);
  };

  const handleEditSubmit = (id: string) => {
    setEditErrorMsg(null);

    const cleanUsername = editUsername.trim();
    const cleanName = editName.trim();

    if (!cleanUsername || !editPassword || !cleanName) {
      setEditErrorMsg('请填写所有必填字段');
      return;
    }

    // Check duplicate username (except current editing account)
    const exists = admins.some(a => a.id !== id && a.username.toLowerCase() === cleanUsername.toLowerCase());
    if (exists) {
      setEditErrorMsg(`用户名 "${cleanUsername}" 已被占用，请更换`);
      return;
    }

    onUpdateAdmin({
      id,
      username: cleanUsername,
      password: editPassword,
      name: cleanName,
      role: editRole,
    });

    setEditingId(null);
  };

  const handleDeleteClick = (admin: AdminAccount) => {
    // Safety check 1: cannot delete yourself
    if (admin.username === currentUser) {
      alert('抱歉，您不能删除当前正在登录的管理员账号！');
      return;
    }

    // Safety check 2: must have at least one super admin
    if (admin.role === 'super') {
      const superCount = admins.filter(a => a.role === 'super').length;
      if (superCount <= 1) {
        alert('警告：系统中必须保留至少一个超级管理员 (super) 账号，无法删除此账号！');
        return;
      }
    }

    // Safety check 3: must have at least one admin account overall
    if (admins.length <= 1) {
      alert('系统中必须保留至少一个管理员账号！');
      return;
    }

    if (confirm(`您确定要永久删除管理员账号【${admin.name} (${admin.username})】吗？此操作不可逆。`)) {
      onDeleteAdmin(admin.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-500" />
            系统管理员账号管理
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">新增、修改或删除具备系统登录权限的管理员，支持多账号协同管理</p>
        </div>
        
        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-colors shadow-2xs cursor-pointer"
        >
          {isAdding ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          {isAdding ? '取消添加' : '新增管理员账号'}
        </button>
      </div>

      {/* Add Admin Form */}
      {isAdding && (
        <form onSubmit={handleAddSubmit} className="bg-white p-5 rounded-xl border border-indigo-100 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-50">
            <UserPlus className="w-4 h-4 text-indigo-500" />
            <span className="text-xs font-bold text-slate-800">填写新管理员基本信息</span>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-[11px] rounded-lg flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                登录用户名 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={e => setUsername(e.target.value.trim())}
                placeholder="例如: billing_admin"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                登录密码 <span className="text-rose-500">*</span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="密码不少于6位"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                使用者真实姓名 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="例如: 财务李姐"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                系统权限角色 <span className="text-rose-500">*</span>
              </label>
              <select
                value={role}
                onChange={e => setRole(e.target.value as 'super' | 'admin')}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-700"
              >
                <option value="admin">系统普通管理员 (admin)</option>
                <option value="super">超级管理员 (super)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              确认保存
            </button>
          </div>
        </form>
      )}

      {/* Query/Search and Admin Table Card */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden space-y-4 p-4">
        {/* Search Bar */}
        <div className="flex items-center gap-2 max-w-sm bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/50">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="在用户名/真实姓名/角色中快速搜索..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full text-xs text-slate-700 bg-transparent focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="p-0.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Administrators Grid */}
        <div className="border border-slate-100 rounded-xl overflow-hidden">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100">
                <th className="px-6 py-3.5 text-xs font-semibold text-slate-500">使用者姓名</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-slate-500">登录用户名</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-slate-500">登录密码</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-slate-500">角色权限</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    没有找到符合条件的管理员账号。
                  </td>
                </tr>
              ) : (
                filteredAdmins.map(admin => {
                  const isEditing = editingId === admin.id;
                  const isCurrent = admin.username === currentUser;

                  return (
                    <tr key={admin.id} className={`hover:bg-slate-50/20 transition-colors ${isCurrent ? 'bg-indigo-50/10' : ''}`}>
                      {/* Name Col */}
                      <td className="px-6 py-4 font-semibold text-slate-800">
                        {isEditing ? (
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            className="w-full max-w-[140px] px-2 py-1 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        ) : (
                          <span className="flex items-center gap-1.5">
                            {admin.name}
                            {isCurrent && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600 bg-indigo-50 rounded">
                                <UserCheck className="w-2.5 h-2.5" />
                                当前账号
                              </span>
                            )}
                          </span>
                        )}
                      </td>

                      {/* Username Col */}
                      <td className="px-6 py-4 font-mono font-medium text-slate-600">
                        {isEditing ? (
                          <input
                            type="text"
                            required
                            value={editUsername}
                            onChange={e => setEditUsername(e.target.value.trim())}
                            className="w-full max-w-[140px] px-2 py-1 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        ) : (
                          admin.username
                        )}
                      </td>

                      {/* Password Col */}
                      <td className="px-6 py-4 font-mono">
                        {isEditing ? (
                          <input
                            type="text"
                            required
                            value={editPassword}
                            onChange={e => setEditPassword(e.target.value)}
                            className="w-full max-w-[140px] px-2 py-1 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <span>
                              {showPasswords[admin.id] ? admin.password : '••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleTogglePassword(admin.id)}
                              className="text-slate-400 hover:text-slate-600 transition-colors p-0.5 rounded cursor-pointer"
                              title={showPasswords[admin.id] ? '隐藏密码' : '显示密码'}
                            >
                              {showPasswords[admin.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Role Col */}
                      <td className="px-6 py-4">
                        {isEditing ? (
                          <select
                            value={editRole}
                            onChange={e => setEditRole(e.target.value as 'super' | 'admin')}
                            className="px-2 py-1 text-xs border border-slate-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                          >
                            <option value="admin">普通管理员 (admin)</option>
                            <option value="super">超级管理员 (super)</option>
                          </select>
                        ) : (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            admin.role === 'super' 
                              ? 'bg-purple-50 text-purple-600 border border-purple-100' 
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            <ShieldCheck className="w-3 h-3" />
                            {admin.role === 'super' ? '超级管理员' : '普通管理员'}
                          </span>
                        )}
                      </td>

                      {/* Actions Col */}
                      <td className="px-6 py-4 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditSubmit(admin.id)}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                              title="保存修改"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1 text-slate-400 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                              title="取消"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(admin)}
                              className="p-1 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                              title="编辑管理员账号"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isCurrent}
                              onClick={() => handleDeleteClick(admin)}
                              className={`p-1 rounded-lg transition-colors cursor-pointer ${
                                isCurrent 
                                  ? 'text-slate-300 cursor-not-allowed' 
                                  : 'text-rose-600 hover:bg-rose-50'
                              }`}
                              title={isCurrent ? '无法删除您自己当前正在登录的账户' : '删除管理员'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Safety Info/Tip box */}
      <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 flex gap-3 text-blue-900">
        <KeyRound className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
        <div className="text-[11px] leading-relaxed text-blue-800">
          <p className="font-semibold">安全协同及操作机制：</p>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>当创建了多个管理员账户后，所有人均可使用自己对应的账户与密码进行登录和分摊核算。</li>
            <li>系统<strong>不会明文传输或远程同步</strong>您的密码。管理员数据与宿舍、员工、账单一起安全持久化存储在您本地沙箱的加密空间内。</li>
            <li><strong>防误锁自我保护机制：</strong>系统会自动检测并拒绝任何试图删除您自身或删除最后一个超级管理员的指令，以防您永久被锁在系统外部。</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

