import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  User,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { AnnouncementRecord, CategoryRecord, PublicUser, UrlLibraryRecord } from '../types/gardenind';
import { BrandMark } from './BrandMark';
import { MemberCard } from './member/MemberCard';
import { MemberProfile } from './member/MemberProfile';
import { MemberUrlLibrary } from './member/MemberUrlLibrary';

export type MemberTab = 'dashboard' | 'card' | 'library' | 'announcements' | 'profile';

interface MemberDashboardProps {
  user: PublicUser;
  onLogout: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const NAV_ITEMS: Array<{ id: MemberTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'card', label: 'Member Card', icon: Award },
  { id: 'library', label: 'Perpustakaan URL', icon: Link2 },
  { id: 'announcements', label: 'Pengumuman', icon: Megaphone },
  { id: 'profile', label: 'Profil', icon: User },
];

export const MemberDashboard: React.FC<MemberDashboardProps> = ({
  user,
  onLogout,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<MemberTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [memberInfo, setMemberInfo] = useState<PublicUser>(user);
  const [summary, setSummary] = useState({
    totalActiveUrls: 0,
    totalActiveCategories: 0,
    totalAnnouncements: 0,
  });
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [urls, setUrls] = useState<UrlLibraryRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);

  const loadMemberData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getMemberDashboard();
      setMemberInfo(data.member);
      setSummary(data.summary);
      setCategories(data.categories);
      setUrls(data.urls);
      setAnnouncements(data.announcements);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat data portal member.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadMemberData();
  }, [loadMemberData]);

  const selectTab = (tab: MemberTab) => {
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
            <div className="text-xs text-[#C4A15A] truncate">Member Hub</div>
          </div>
        </div>

        <nav aria-label="Menu Member" className="flex-1 p-4 space-y-1">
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

        <div className="p-4 border-t border-white/10">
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
          <span className="font-display text-sm font-semibold">GARDENIND MEMBER</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Tutup menu member' : 'Buka menu member'}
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
                <div className="text-sm font-semibold">{memberInfo.FULL_NAME}</div>
                <div className="text-xs font-mono text-[#C4A15A]">{memberInfo.MEMBER_ID}</div>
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

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Member Top Welcome Strip */}
        <div className="bg-white border-b border-[#173D2B]/10 px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#26332C]/65">
                Selamat Datang, <strong className="text-[#173D2B]">{memberInfo.FULL_NAME}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs mt-0.5">
                <span className="font-mono font-semibold text-[#173D2B]">{memberInfo.MEMBER_ID}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#6A9B52]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {memberInfo.MEMBERSHIP_STATUS}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#173D2B]/15 text-xs font-semibold text-[#173D2B] hover:bg-[#F6F5EB] cursor-pointer self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#173D2B]">
                  Dashboard Pelanggan
                </h1>
                <p className="text-sm text-[#26332C]/75 mt-1">
                  Ringkasan keanggotaan, pustaka URL digital, dan pengumuman terbaru dari Gardenind.
                </p>
              </div>

              {/* Summary Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-[#173D2B]/10">
                  <div className="flex items-center justify-between text-xs text-[#26332C]/70 mb-2">
                    <span>Status Membership</span>
                    <CheckCircle2 className="w-4 h-4 text-[#6A9B52]" aria-hidden="true" />
                  </div>
                  <div className="font-display text-2xl font-semibold text-[#173D2B]">
                    {memberInfo.MEMBERSHIP_STATUS}
                  </div>
                  <div className="text-xs text-[#C4A15A] font-semibold mt-1">PELANGGAN SETIA</div>
                </div>

                <button
                  type="button"
                  onClick={() => selectTab('library')}
                  className="text-left p-5 rounded-2xl bg-white border border-[#173D2B]/10 hover:border-[#173D2B]/30 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#26332C]/70 mb-2">
                    <span>Jumlah URL Library</span>
                    <Link2 className="w-4 h-4 text-[#173D2B]" aria-hidden="true" />
                  </div>
                  <div className="font-mono text-3xl font-semibold text-[#173D2B] tabular-nums">
                    {summary.totalActiveUrls}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#6A9B52] mt-1">
                    Buka Perpustakaan <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                </button>

                <div className="p-5 rounded-2xl bg-white border border-[#173D2B]/10">
                  <div className="flex items-center justify-between text-xs text-[#26332C]/70 mb-2">
                    <span>Jumlah Kategori</span>
                    <FolderKanban className="w-4 h-4 text-[#C4A15A]" aria-hidden="true" />
                  </div>
                  <div className="font-mono text-3xl font-semibold text-[#173D2B] tabular-nums">
                    {summary.totalActiveCategories}
                  </div>
                  <div className="text-xs text-[#26332C]/65 mt-1">Topik & layanan tanaman</div>
                </div>
              </div>

              {/* Latest Announcements */}
              <div className="bg-white rounded-2xl border border-[#173D2B]/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#C4A15A]" aria-hidden="true" />
                    <h2 className="font-display text-lg font-semibold text-[#173D2B]">
                      Pengumuman Terbaru
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab('announcements')}
                    className="text-xs font-semibold text-[#173D2B] hover:underline cursor-pointer"
                  >
                    Lihat Semua
                  </button>
                </div>

                {loading ? (
                  <p className="text-sm text-[#26332C]/65">Memuat pengumuman...</p>
                ) : announcements.length === 0 ? (
                  <p className="text-sm text-[#26332C]/65">Belum ada pengumuman aktif saat ini.</p>
                ) : (
                  <div className="divide-y divide-[#173D2B]/10">
                    {announcements.slice(0, 3).map((ann) => (
                      <div key={ann.ANNOUNCEMENT_ID} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="font-mono text-xs text-[#6A9B52] mb-1 tabular-nums">
                          {ann.PUBLICATION_DATE}
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#173D2B]">
                          {ann.TITLE}
                        </h3>
                        <p className="text-sm text-[#26332C]/80 mt-1 leading-relaxed">{ann.CONTENT}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'card' && <MemberCard member={memberInfo} />}

          {activeTab === 'library' && (
            <MemberUrlLibrary
              urls={urls}
              categories={categories}
              loading={loading}
              onRefresh={loadMemberData}
            />
          )}

          {activeTab === 'announcements' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#173D2B]">
                  Pengumuman Gardenind
                </h1>
                <p className="text-sm text-[#26332C]/75 mt-1">
                  Informasi resmi seputar racikan pupuk, pembibitan, dan layanan pelanggan.
                </p>
              </div>
              {announcements.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#173D2B]/10 p-8 text-center text-sm text-[#26332C]/70">
                  Belum ada pengumuman aktif.
                </div>
              ) : (
                <div className="space-y-4">
                  {announcements.map((ann) => (
                    <article
                      key={ann.ANNOUNCEMENT_ID}
                      className="bg-white rounded-2xl border border-[#173D2B]/12 p-6"
                    >
                      <div className="font-mono text-xs text-[#6A9B52] mb-1.5 tabular-nums">
                        {ann.PUBLICATION_DATE}
                      </div>
                      <h2 className="font-display text-xl font-semibold text-[#173D2B] mb-2">
                        {ann.TITLE}
                      </h2>
                      <p className="text-sm text-[#26332C]/85 leading-relaxed">{ann.CONTENT}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <MemberProfile member={memberInfo} onToast={onToast} />
          )}
        </main>
      </div>
    </div>
  );
};
