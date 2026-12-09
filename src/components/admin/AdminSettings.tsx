import React, { useEffect, useState } from 'react';
import { Check, Copy, Database, Download, FileCode2, RefreshCw, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { ActivityLogRecord, SettingRecord } from '../../types/gardenind';

interface AdminSettingsProps {
  settings: SettingRecord[];
  logs: ActivityLogRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export const AdminSettings: React.FC<AdminSettingsProps> = ({
  settings,
  logs,
  loading,
  onRefresh,
  onToast,
}) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [gasFiles, setGasFiles] = useState<Record<string, string> | null>(null);
  const [activeGasTab, setActiveGasTab] = useState<'code.gs' | 'setup.gs' | 'index.html'>('code.gs');
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const s of settings) {
      next[s.SETTING_KEY] = s.SETTING_VALUE;
    }
    setValues(next);
  }, [settings]);

  useEffect(() => {
    api
      .getGasBundle()
      .then((res) => setGasFiles(res.files))
      .catch(() => setGasFiles(null));
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = Object.entries(values).map(([SETTING_KEY, SETTING_VALUE]) => ({
        SETTING_KEY,
        SETTING_VALUE,
      }));
      await api.updateSettings(payload);
      onToast('success', 'Pengaturan portal berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunSafeMigration = async () => {
    setMigrating(true);
    try {
      const res = await api.runSafeMigration();
      onToast(
        'success',
        `Safe Migration selesai: ${res.preservedUsers} akun terjaga, +${res.addedCategories} kategori, +${res.addedSettings} pengaturan.`,
      );
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menjalankan Safe Migration.');
    } finally {
      setMigrating(false);
    }
  };

  const handleCopyGas = async (fileName: string) => {
    if (!gasFiles?.[fileName]) return;
    await navigator.clipboard.writeText(gasFiles[fileName]);
    setCopiedFile(fileName);
    onToast('success', `Isi file ${fileName} disalin ke clipboard.`);
    setTimeout(() => setCopiedFile(null), 2000);
  };

  const handleDownloadGas = (fileName: string) => {
    if (!gasFiles?.[fileName]) return;
    const blob = new Blob([gasFiles[fileName]], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-[#26332C]/70">Memuat pengaturan...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#173D2B]">
          Pengaturan & Integrasi Database
        </h1>
        <p className="text-sm text-[#26332C]/75 mt-1">
          Konfigurasi profil usaha, Safe Migration database, serta kode Google Apps Script siap pakai.
        </p>
      </div>

      {/* Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-2xl border border-[#173D2B]/10 p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold text-[#173D2B]">Konfigurasi Portal</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {settings.map((setting) => (
            <div key={setting.SETTING_KEY}>
              <label
                htmlFor={`set-${setting.SETTING_KEY}`}
                className="block text-xs font-semibold text-[#26332C] mb-1"
              >
                {setting.SETTING_KEY}
              </label>
              <input
                id={`set-${setting.SETTING_KEY}`}
                type="text"
                value={values[setting.SETTING_KEY] ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [setting.SETTING_KEY]: e.target.value }))
                }
                className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
              />
              <p className="text-xs text-[#26332C]/60 mt-1">{setting.DESCRIPTION}</p>
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#173D2B] hover:bg-[#204E38] text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Safe Migration */}
      <div className="bg-white rounded-2xl border border-[#173D2B]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#173D2B]">
            <Database className="w-4 h-4 text-[#6A9B52]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">Pemeriksaan Struktur & Safe Migration</h2>
          </div>
          <p className="text-sm text-[#26332C]/75">
            Memverifikasi kelengkapan 6 tabel dan 13 kategori default tanpa menghapus data member maupun kata sandi yang sudah ada.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunSafeMigration}
          disabled={migrating}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F6F5EB] hover:bg-[#ECEAD9] border border-[#173D2B]/20 text-[#173D2B] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${migrating ? 'animate-spin' : ''}`} aria-hidden="true" />
          {migrating ? 'Memeriksa...' : 'Jalankan Safe Migration'}
        </button>
      </div>

      {/* Google Apps Script 3-File Bundle */}
      {gasFiles && (
        <div className="bg-white rounded-2xl border border-[#173D2B]/10 overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#173D2B]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#173D2B]">
                <FileCode2 className="w-4 h-4 text-[#C4A15A]" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold">
                  Paket Google Apps Script (3 File Utama)
                </h2>
              </div>
              <p className="text-xs text-[#26332C]/70 mt-1">
                Salin atau unduh file <span className="font-mono">code.gs</span>,{' '}
                <span className="font-mono">setup.gs</span>, dan <span className="font-mono">index.html</span> untuk
                diterapkan ke proyek Google Apps Script & Google Sheets Anda.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyGas(activeGasTab)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#173D2B]/20 text-xs font-semibold text-[#173D2B] hover:bg-[#F6F5EB] cursor-pointer"
              >
                {copiedFile === activeGasTab ? (
                  <Check className="w-3.5 h-3.5 text-[#6A9B52]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Salin {activeGasTab}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadGas(activeGasTab)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#173D2B] text-white text-xs font-semibold hover:bg-[#204E38] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh
              </button>
            </div>
          </div>

          <div className="flex border-b border-[#173D2B]/10 bg-[#F6F5EB]/60 px-4 gap-2 pt-2">
            {(['code.gs', 'setup.gs', 'index.html'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveGasTab(tab)}
                className={`px-4 py-2 text-xs font-mono font-semibold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
                  activeGasTab === tab
                    ? 'border-[#173D2B] bg-white text-[#173D2B]'
                    : 'border-transparent text-[#26332C]/65 hover:text-[#173D2B]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <pre className="p-4 max-h-80 overflow-auto bg-[#26332C] text-[#F6F5EB] text-xs font-mono leading-relaxed">
            <code>{gasFiles[activeGasTab] || '// Memuat berkas...'}</code>
          </pre>
        </div>
      )}

      {/* Full Activity Log */}
      <div className="bg-white rounded-2xl border border-[#173D2B]/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#173D2B]/10">
          <h2 className="font-display text-lg font-semibold text-[#173D2B]">
            Log Aktivitas Sistem ({logs.length})
          </h2>
        </div>
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F6F5EB]/80 text-[#26332C]/75 sticky top-0">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Waktu</th>
                <th className="py-2.5 px-4 font-semibold">ID</th>
                <th className="py-2.5 px-4 font-semibold">Aktivitas</th>
                <th className="py-2.5 px-4 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#173D2B]/10">
              {logs.map((log) => (
                <tr key={log.LOG_ID}>
                  <td className="py-2 px-4 font-mono whitespace-nowrap tabular-nums">
                    {new Date(log.TIMESTAMP).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2 px-4 font-mono whitespace-nowrap">{log.MEMBER_ID}</td>
                  <td className="py-2 px-4 font-semibold text-[#6A9B52] whitespace-nowrap">
                    {log.ACTIVITY_TYPE}
                  </td>
                  <td className="py-2 px-4">{log.ACTIVITY_DETAIL}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
