import React, { useCallback, useEffect, useState } from 'react';
import {
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type {
  ActivityLogRecord,
  AnnouncementRecord,
  CategoryRecord,
  DashboardStats,
  PublicUser,
  SettingRecord,
  UrlLibraryRecord,
} from '../types/gardenind';
import { BrandMark } from './BrandMark';
import { AdminOverview } from './admin/AdminOverview';
import { AdminSettings } from './admin/AdminSettings';
import { AnnouncementManagement } from './admin/AnnouncementManagement';
import { CategoryManagement } from './admin/CategoryManagement';
import { MemberManagement } from './admin/MemberManagement';
import { UrlLibraryManagement } from './admin/UrlLibraryManagement';

export type AdminTab = 'overview' | 'members' | 'urls' | 'categories' | 'announcements' | 'settings';

interface AdminDashboardProps {
  user: PublicUser;
  onLogout: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'members', label: 'Manajemen Member', icon: Users },
  { id: 'urls', label: 'URL Library', icon: Link2 },
  { id: 'categories', label: 'Kategori', icon: FolderKanban },
  { id: 'announcements', label: 'Pengumuman', icon: Megaphone },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  onLogout,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [members, setMembers] = useState<PublicUser[]>([]);
  const [urls, setUrls] = useState<UrlLibraryRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [settings, setSettings] = useState<SettingRecord[]>([]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, mem, u, cat, ann, set] = await Promise.all([
        api.getAdminOverview(),
        api.getMembers(),
        api.getUrls(),
        api.getCategories(),
        api.getAnnouncements(),
        api.getSettings(),
      ]);
      setStats(ov.stats);
      setLogs(ov.recentLogs);
      setMembers(mem.members);
      setUrls(u.urls);
      setCategories(cat.categories);
      setAnnouncements(ann.announcements);
      setSettings(set.settings);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat data dashboard Admin.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F5EB] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#173D2B] text-white min-h-screen sticky top-0">
        <div className="p-6 border-b border-white/10 flex items-center gap-3">
          <BrandMark className="w-9 h-9 shrink-0" variant="gold" />
          <div className="min-w-0">
            <div className="font-display text-base font-semibold tracking-tight truncate">
              GARDENIND
            </div>
            <div className="text-xs text-[#C4A15A] truncate">Admin Console</div>
          </div>
        </div>

        <nav aria-label="Menu Admin" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white/12 text-white'
                    : 'text-white/75 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C4A15A]' : ''}`} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="px-3 py-2 rounded-xl bg-white/5">
            <div className="text-xs font-semibold truncate">{user.FULL_NAME}</div>
            <div className="text-xs font-mono text-[#C4A15A]">{user.MEMBER_ID}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/85 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#C4A15A]" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#173D2B] text-white px-4 h-14 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <BrandMark className="w-7 h-7" variant="gold" />
          <span className="font-display text-sm font-semibold">GARDENIND ADMIN</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          aria-expanded={mobileMenuOpen}
          className="p-2 rounded-lg text-white hover:bg-white/10"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[85vw] bg-[#173D2B] text-white h-full p-4 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="px-3 py-3 mb-2 border-b border-white/10">
                <div className="text-sm font-semibold">{user.FULL_NAME}</div>
                <div className="text-xs font-mono text-[#C4A15A]">{user.MEMBER_ID}</div>
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-white/15 text-white' : 'text-white/80'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#C4A15A]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-white bg-white/10"
            >
              <LogOut className="w-4 h-4 text-[#C4A15A]" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {activeTab === 'overview' && (
          <AdminOverview
            stats={stats}
            logs={logs}
            loading={loading}
            onNavigateTab={(tab) => selectTab(tab)}
          />
        )}
        {activeTab === 'members' && (
          <MemberManagement
            members={members}
            loading={loading}
            onRefresh={loadAllData}
            onToast={onToast}
          />
        )}
        {activeTab === 'urls' && (
          <UrlLibraryManagement
            urls={urls}
            categories={categories}
            loading={loading}
            onRefresh={loadAllData}
            onToast={onToast}
          />
        )}
        {activeTab === 'categories' && (
          <CategoryManagement
            categories={categories}
            loading={loading}
            onRefresh={loadAllData}
            onToast={onToast}
          />
        )}
        {activeTab === 'announcements' && (
          <AnnouncementManagement
            announcements={announcements}
            loading={loading}
            onRefresh={loadAllData}
            onToast={onToast}
          />
        )}
        {activeTab === 'settings' && (
          <AdminSettings
            settings={settings}
            logs={logs}
            loading={loading}
            onRefresh={loadAllData}
            onToast={onToast}
          />
        )}
      </main>
    </div>
  );
};
