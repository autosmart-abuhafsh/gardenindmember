import React from 'react';
import {
  Activity,
  Clock,
  FolderKanban,
  Link2,
  PauseCircle,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ActivityLogRecord, DashboardStats } from '../../types/gardenind';

interface AdminOverviewProps {
  stats: DashboardStats | null;
  logs: ActivityLogRecord[];
  loading: boolean;
  onNavigateTab: (tab: 'members' | 'urls' | 'categories' | 'announcements') => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  stats,
  logs,
  loading,
  onNavigateTab,
}) => {
  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-[#173D2B]/10 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Member',
      value: stats.totalMembers,
      icon: Users,
      tone: 'text-[#173D2B]',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Member Aktif',
      value: stats.activeMembers,
      icon: UserCheck,
      tone: 'text-[#6A9B52]',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Member Nonaktif',
      value: stats.inactiveMembers + stats.suspendedMembers,
      icon: PauseCircle,
      tone: 'text-amber-700',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Member Kedaluwarsa',
      value: stats.expiredMembers,
      icon: Clock,
      tone: 'text-red-700',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Total URL Library',
      value: stats.totalUrls,
      subtext: `${stats.activeUrls} aktif dipublikasikan`,
      icon: Link2,
      tone: 'text-[#173D2B]',
      action: () => onNavigateTab('urls'),
    },
    {
      label: 'Total Kategori',
      value: stats.totalCategories,
      icon: FolderKanban,
      tone: 'text-[#C4A15A]',
      action: () => onNavigateTab('categories'),
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#173D2B]">
          Ringkasan Portal Gardenind
        </h1>
        <p className="text-sm text-[#26332C]/75 mt-1">
          Pantau statistik keanggotaan, pustaka URL digital, dan aktivitas terbaru pelanggan.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.action}
              className="text-left p-5 rounded-2xl bg-white border border-[#173D2B]/10 hover:border-[#173D2B]/30 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#26332C]/70">{card.label}</span>
                <Icon className={`w-4 h-4 ${card.tone}`} aria-hidden="true" />
              </div>
              <div className="font-mono text-3xl font-semibold text-[#173D2B] tabular-nums">
                {card.value}
              </div>
              {card.subtext ? (
                <p className="text-xs text-[#6A9B52] mt-1 font-medium">{card.subtext}</p>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-[#173D2B]/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#173D2B]/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#6A9B52]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#173D2B]">
              Riwayat Aktivitas Terbaru
            </h2>
          </div>
          <span className="text-xs text-[#26332C]/60 tabular-nums">{logs.length} catatan</span>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#26332C]/70">
            Belum ada riwayat aktivitas tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F6F5EB]/70 text-xs text-[#26332C]/70 border-b border-[#173D2B]/10">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Waktu</th>
                  <th className="py-2.5 px-4 font-semibold">Aktor</th>
                  <th className="py-2.5 px-4 font-semibold">Jenis</th>
                  <th className="py-2.5 px-4 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#173D2B]/10">
                {logs.slice(0, 12).map((log) => (
                  <tr key={log.LOG_ID} className="hover:bg-[#F6F5EB]/40">
                    <td className="py-2.5 px-4 font-mono text-xs text-[#26332C]/70 whitespace-nowrap tabular-nums">
                      {new Date(log.TIMESTAMP).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-[#173D2B] whitespace-nowrap">
                      {log.MEMBER_ID}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-[#6A9B52] whitespace-nowrap">
                      {log.ACTIVITY_TYPE}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#26332C]">{log.ACTIVITY_DETAIL}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
