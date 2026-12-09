import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { api } from '../services/api';
import type { AuthSession } from '../types/gardenind';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

interface LoginViewProps {
  mode: 'member' | 'admin';
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBack: () => void;
  onSwitchMode: (mode: 'member' | 'admin') => void;
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  mode,
  theme,
  onToggleTheme,
  onBack,
  onSwitchMode,
  onLoginSuccess,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [checkingAdminSetup, setCheckingAdminSetup] = useState(mode === 'admin');
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [setupFullName, setSetupFullName] = useState('Indah Nilasari, S.Pd.');
  const [setupAdminId, setSetupAdminId] = useState('ADMIN-GDI-01');

  useEffect(() => {
    setError(null);
    setPassword('');
    setShowPassword(false);
    if (mode === 'admin') {
      setCheckingAdminSetup(true);
      api
        .getAdminStatus()
        .then((status) => {
          setNeedsInitialSetup(status.needsInitialSetup);
          if (status.needsInitialSetup) {
            setIdentifier('ADMIN-GDI-01');
          }
        })
        .catch(() => {
          setNeedsInitialSetup(false);
        })
        .finally(() => setCheckingAdminSetup(false));
    } else {
      setNeedsInitialSetup(false);
    }
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'admin' && needsInitialSetup) {
        const session = await api.setupInitialAdmin({
          adminId: setupAdminId.trim(),
          fullName: setupFullName.trim(),
          password,
        });
        onLoginSuccess(session);
        return;
      }

      if (mode === 'admin') {
        const session = await api.loginAdmin({ adminId: identifier.trim(), password });
        onLoginSuccess(session);
      } else {
        const session = await api.loginMember({ memberId: identifier.trim(), password });
        onLoginSuccess(session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal. Silakan periksa kembali data Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 sm:px-6 text-[#2E1021] dark:text-[#FDF2F8]">
      <div className="max-w-md w-full mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] hover:text-[#BE185D] dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Beranda
          </button>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="bg-white/92 dark:bg-[#1F0F19]/92 backdrop-blur-md rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 p-6 sm:p-8 shadow-xl shadow-pink-900/10"
        >
          <div className="flex items-center gap-3 mb-6">
            <BrandMark className="w-10 h-10 shrink-0" variant={theme === 'dark' ? 'gold' : 'rose'} />
            <div>
              <p className="text-xs font-semibold text-[#DB2777] dark:text-[#F472B6]">Gardenind Member Hub</p>
              <h1 className="font-display text-2xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
                {mode === 'admin'
                  ? needsInitialSetup
                    ? 'Aktivasi Admin Pertama'
                    : 'Login Admin'
                  : 'Login Member'}
              </h1>
            </div>
          </div>

          {checkingAdminSetup ? (
            <div className="py-10 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75">
              Memeriksa konfigurasi sistem...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/35 text-red-900 dark:text-red-100 text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {mode === 'admin' && needsInitialSetup ? (
                <>
                  <div className="p-3.5 rounded-xl bg-[#FFF7FA] dark:bg-[#291522] border border-[#BE185D]/20 dark:border-pink-400/25 text-xs text-[#2E1021] dark:text-[#FBCFE8] leading-relaxed">
                    Belum ada akun Admin yang tersimpan. Buat akun Admin utama pertama untuk mulai mengelola member dan
                    Perpustakaan URL Gardenind.
                  </div>
                  <div>
                    <label htmlFor="setup-admin-id" className="block text-sm font-medium mb-1.5">
                      ID Admin
                    </label>
                    <input
                      id="setup-admin-id"
                      type="text"
                      required
                      value={setupAdminId}
                      onChange={(e) => setSetupAdminId(e.target.value)}
                      placeholder="ADMIN-GDI-01"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-admin-name" className="block text-sm font-medium mb-1.5">
                      Nama Pengelola
                    </label>
                    <input
                      id="setup-admin-name"
                      type="text"
                      required
                      value={setupFullName}
                      onChange={(e) => setSetupFullName(e.target.value)}
                      placeholder="Indah Nilasari, S.Pd."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label htmlFor="login-identifier" className="block text-sm font-medium mb-1.5">
                    {mode === 'admin' ? 'ID Admin' : 'ID Member'}
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={mode === 'admin' ? 'Contoh: ADMIN-GDI-01' : 'Contoh: GDI-2026-0001'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium mb-1.5">
                  {mode === 'admin' && needsInitialSetup ? 'Password Admin Baru (min. 6 karakter)' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={needsInitialSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#BE185D] dark:hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] disabled:opacity-60 text-white text-sm font-semibold shadow-md shadow-pink-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {mode === 'admin' ? (
                  <ShieldCheck className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                ) : (
                  <UserCheck className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                )}
                <span>
                  {loading
                    ? 'Memverifikasi...'
                    : mode === 'admin'
                      ? needsInitialSetup
                        ? 'Aktifkan & Masuk Dashboard Admin'
                        : 'Masuk sebagai Admin'
                      : 'Masuk sebagai Member'}
                </span>
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#BE185D]/12 dark:border-pink-400/15 space-y-3">
            {mode === 'member' ? (
              <div className="flex items-start gap-2 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75">
                <Lock className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F5B841] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Tidak tersedia pendaftaran mandiri. Keanggotaan hanya tersedia bagi pelanggan yang telah didaftarkan oleh
                  Admin Gardenind.
                </span>
              </div>
            ) : null}

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6D3B54] dark:text-[#FBCFE8]/70">
                {mode === 'member' ? 'Pengelola Gardenind?' : 'Pelanggan terdaftar?'}
              </span>
              <button
                type="button"
                onClick={() => onSwitchMode(mode === 'member' ? 'admin' : 'member')}
                className="font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer"
              >
                {mode === 'member' ? 'Buka Login Admin' : 'Buka Login Member'}
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      <p className="text-center text-xs text-[#6D3B54]/80 dark:text-[#FBCFE8]/60 mt-8">
        Gardenind — Garden Flower Indah · Portal Keanggotaan Digital
      </p>
    </div>
  );
};

