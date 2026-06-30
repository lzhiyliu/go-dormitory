import React, { useState } from 'react';
import { Zap, ShieldCheck, Lock, User, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { AdminAccount } from '../types';

interface LoginProps {
  onLogin: (username: string) => void;
  admins: AdminAccount[];
}

export default function Login({ onLogin, admins }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    // Natural 500ms delay for premium loading experience
    setTimeout(() => {
      const match = admins.find(
        a => a.username.trim() === username.trim() && a.password === password
      );

      if (match) {
        onLogin(match.username.trim());
      } else {
        setError('用户名或密码错误，请检查！(默认：admin / admin123)');
        setIsLoading(false);
      }
    }, 550);
  };

  return (
    <div className="min-h-screen bg-slate-50/70 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Animated Brand Header */}
        <div className="flex flex-col items-center">
          <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-md flex items-center justify-center animate-pulse">
            <Zap className="w-8 h-8" />
          </div>
          <h2 className="mt-6 text-center text-2xl font-extrabold text-slate-900 tracking-tight">
            宿舍水电公摊财务计算系统
          </h2>
          <p className="mt-2 text-center text-xs text-slate-500 font-medium">
            按在宿“人·天”数精准公摊 · 一键导出财务核算报表
          </p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm border border-slate-100 sm:rounded-2xl sm:px-10 space-y-6">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Error Message */}
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl flex items-center gap-2 animate-shake">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="font-semibold">{error}</span>
              </div>
            )}

            {/* Username Input */}
            <div>
              <label htmlFor="username" className="block text-xs font-semibold text-slate-700 mb-1.5">
                管理员账号
              </label>
              <div className="relative rounded-lg shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-4 h-4 text-slate-400" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入您的用户名"
                  className="block w-full pl-10 pr-3 py-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                登录密码
              </label>
              <div className="relative rounded-lg shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-4 h-4 text-slate-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入您的密码"
                  className="block w-full pl-10 pr-10 py-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 h-4" /> : <Eye className="h-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Pre-fill Tip Box */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100/80 text-[10px] text-slate-500 leading-relaxed space-y-1">
              <p className="font-semibold text-slate-700 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                系统测试提示：
              </p>
              <p>为了方便您直接点击体验，已为您预填测试密码。可以直接点击登录。</p>
              <p>管理员账户: <span className="font-semibold text-slate-800">admin</span>， 密码: <span className="font-semibold text-slate-800">admin123</span></p>
            </div>

            {/* Submit Button */}
            <div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all cursor-pointer disabled:bg-indigo-400"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    正在登录中...
                  </span>
                ) : (
                  '登 录 系 统'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <footer className="mt-12 text-center text-slate-400 text-[10px] font-medium leading-relaxed">
        <p>© 2026 宿舍水电分摊财务计算系统 · 专为财务与行政管理定制</p>
        <p className="text-slate-300 mt-1">本地安全运行 · 单文件物理备份 · 支持 Excel (WPS/Office) 导出与数据归档</p>
      </footer>
    </div>
  );
}

