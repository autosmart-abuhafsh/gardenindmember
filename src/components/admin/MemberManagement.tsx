import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  PauseCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import type { MembershipStatus, PublicUser } from '../../types/gardenind';

interface MemberManagementProps {
  members: PublicUser[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

function StatusCell({ status }: { status: MembershipStatus }) {
  if (status === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173D2B]">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#6A9B52]" aria-hidden="true" />
        ACTIVE
      </span>
    );
  }
  if (status === 'EXPIRED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        EXPIRED
      </span>
    );
  }
  if (status === 'SUSPENDED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800">
        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
        SUSPENDED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
      <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
      INACTIVE
    </span>
  );
}

export const MemberManagement: React.FC<MemberManagementProps> = ({
  members,
  loading,
  onRefresh,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Form Modal (Create / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<PublicUser | null>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formMemberId, setFormMemberId] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formJoinDate, setFormJoinDate] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formStatus, setFormStatus] = useState<MembershipStatus>('ACTIVE');
  const [formNote, setFormNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal
  const [detailMember, setDetailMember] = useState<PublicUser | null>(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<PublicUser | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<PublicUser | null>(null);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'ALL' && m.MEMBERSHIP_STATUS !== statusFilter) return false;
      if (!q) return true;
      return (
        m.FULL_NAME.toLowerCase().includes(q) ||
        m.MEMBER_ID.toLowerCase().includes(q) ||
        m.WHATSAPP.toLowerCase().includes(q) ||
        m.CITY.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const openCreateModal = async () => {
    setEditingMember(null);
    setFormFullName('');
    setFormWhatsapp('');
    setFormAddress('');
    setFormCity('');
    setFormPassword('');
    setShowFormPassword(false);
    setFormJoinDate(new Date().toISOString().slice(0, 10));
    setFormExpiryDate('');
    setFormStatus('ACTIVE');
    setFormNote('');
    setFormOpen(true);

    try {
      const res = await api.getNextMemberId();
      setFormMemberId(res.nextId);
    } catch {
      setFormMemberId('');
    }
  };

  const openEditModal = (member: PublicUser) => {
    setEditingMember(member);
    setFormFullName(member.FULL_NAME);
    setFormMemberId(member.MEMBER_ID);
    setFormWhatsapp(member.WHATSAPP);
    setFormAddress(member.ADDRESS);
    setFormCity(member.CITY);
    setFormPassword('');
    setFormJoinDate(member.JOIN_DATE);
    setFormExpiryDate(member.EXPIRY_DATE);
    setFormStatus(member.MEMBERSHIP_STATUS);
    setFormNote(member.ADMIN_NOTE);
    setFormOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingMember) {
        await api.updateMember(editingMember.ID, {
          FULL_NAME: formFullName,
          WHATSAPP: formWhatsapp,
          ADDRESS: formAddress,
          CITY: formCity,
          JOIN_DATE: formJoinDate,
          EXPIRY_DATE: formExpiryDate,
          MEMBERSHIP_STATUS: formStatus,
          ADMIN_NOTE: formNote,
        });
        onToast('success', `Data member ${formFullName} berhasil diperbarui.`);
      } else {
        await api.createMember({
          FULL_NAME: formFullName,
          MEMBER_ID: formMemberId,
          WHATSAPP: formWhatsapp,
          ADDRESS: formAddress,
          CITY: formCity,
          PASSWORD: formPassword,
          JOIN_DATE: formJoinDate,
          EXPIRY_DATE: formExpiryDate,
          MEMBERSHIP_STATUS: formStatus,
          ADMIN_NOTE: formNote,
        });
        onToast('success', `Member ${formFullName} (${formMemberId}) berhasil ditambahkan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan data member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (member: PublicUser, nextStatus: MembershipStatus) => {
    try {
      await api.updateMemberStatus(member.ID, nextStatus);
      onToast('success', `Status ${member.MEMBER_ID} diubah menjadi ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengubah status member.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      await api.resetMemberPassword(resetTarget.ID, newResetPassword);
      onToast('success', `Password untuk ${resetTarget.MEMBER_ID} berhasil direset.`);
      setResetTarget(null);
      setNewResetPassword('');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mereset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteMember(deleteTarget.ID);
      onToast('success', `Member ${deleteTarget.FULL_NAME} berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus member.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#173D2B]">
            Manajemen Member
          </h1>
          <p className="text-sm text-[#26332C]/75 mt-1">
            Kelola akun pelanggan terdaftar, ID Member unik, status keanggotaan, dan kata sandi.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#173D2B] hover:bg-[#204E38] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Member
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-[#173D2B]/10 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#26332C]/50 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari member berdasarkan nama, ID, WhatsApp, atau kota"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, ID Member, WhatsApp, atau kota..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#173D2B]/15 bg-[#F6F5EB]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F6F5EB] rounded-xl">
          {['ALL', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#173D2B] text-white'
                  : 'text-[#26332C]/75 hover:text-[#173D2B]'
              }`}
            >
              {st === 'ALL' ? 'Semua' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#173D2B]/10 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#26332C]/70">Memuat daftar member...</div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#26332C]/75">Belum ada data member yang sesuai pencarian.</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#173D2B] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Member Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F6F5EB]/80 text-xs text-[#26332C]/75 border-b border-[#173D2B]/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Nomor</th>
                  <th className="py-3 px-4 font-semibold">ID Member</th>
                  <th className="py-3 px-4 font-semibold">Nama Lengkap</th>
                  <th className="py-3 px-4 font-semibold">WhatsApp</th>
                  <th className="py-3 px-4 font-semibold">Tanggal Bergabung</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#173D2B]/10">
                {filteredMembers.map((member, index) => (
                  <tr key={member.ID} className="hover:bg-[#F6F5EB]/40">
                    <td className="py-3 px-4 font-mono text-xs text-[#26332C]/70 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#173D2B] whitespace-nowrap">
                      {member.MEMBER_ID}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#26332C]">{member.FULL_NAME}</div>
                      {member.CITY ? (
                        <div className="text-xs text-[#26332C]/60">{member.CITY}</div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#26332C]/80 tabular-nums whitespace-nowrap">
                      {member.WHATSAPP || '-'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#26332C]/80 tabular-nums whitespace-nowrap">
                      {member.JOIN_DATE}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusCell status={member.MEMBERSHIP_STATUS} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailMember(member)}
                          aria-label={`Detail ${member.FULL_NAME}`}
                          title="Detail Member"
                          className="p-2 rounded-lg text-[#173D2B] hover:bg-[#173D2B]/10 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          aria-label={`Edit ${member.FULL_NAME}`}
                          title="Edit Member"
                          className="p-2 rounded-lg text-[#173D2B] hover:bg-[#173D2B]/10 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(member);
                            setNewResetPassword('');
                            setShowResetPassword(false);
                          }}
                          aria-label={`Reset Password ${member.FULL_NAME}`}
                          title="Reset Password"
                          className="p-2 rounded-lg text-[#C4A15A] hover:bg-[#C4A15A]/15 cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {member.MEMBERSHIP_STATUS === 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(member, 'INACTIVE')}
                            aria-label={`Nonaktifkan ${member.FULL_NAME}`}
                            title="Nonaktifkan Member"
                            className="p-2 rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer"
                          >
                            <UserX className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(member, 'ACTIVE')}
                            aria-label={`Aktifkan ${member.FULL_NAME}`}
                            title="Aktifkan Member"
                            className="p-2 rounded-lg text-[#6A9B52] hover:bg-[#6A9B52]/10 cursor-pointer"
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(member)}
                          aria-label={`Hapus ${member.FULL_NAME}`}
                          title="Hapus Member"
                          className="p-2 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-form-title"
        >
          <div className="bg-white rounded-2xl border border-[#173D2B]/15 max-w-2xl w-full p-6 my-8 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 id="member-form-title" className="font-display text-xl font-semibold text-[#173D2B]">
                {editingMember ? `Edit Member — ${editingMember.MEMBER_ID}` : 'Tambah Member Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup formulir member"
                className="p-1.5 rounded-lg text-[#26332C]/60 hover:text-[#173D2B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="m-fullname" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    id="m-fullname"
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="Contoh: Siti Rahayu"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  />
                </div>
                <div>
                  <label htmlFor="m-id" className="block text-xs font-semibold text-[#26332C] mb-1">
                    ID Member (Otomatis / Unik)
                  </label>
                  <input
                    id="m-id"
                    type="text"
                    disabled={Boolean(editingMember)}
                    value={formMemberId}
                    onChange={(e) => setFormMemberId(e.target.value.toUpperCase())}
                    placeholder="GDI-2026-0001"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 bg-[#F6F5EB]/50 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B] disabled:opacity-70"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="m-wa" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    id="m-wa"
                    type="text"
                    value={formWhatsapp}
                    onChange={(e) => setFormWhatsapp(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  />
                </div>
                <div>
                  <label htmlFor="m-city" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Kota / Kabupaten
                  </label>
                  <input
                    id="m-city"
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    placeholder="Contoh: Malang, Jawa Timur"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="m-address" className="block text-xs font-semibold text-[#26332C] mb-1">
                  Alamat Lengkap
                </label>
                <input
                  id="m-address"
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Alamat rumah atau kebun pelanggan"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                />
              </div>

              {!editingMember && (
                <div>
                  <label htmlFor="m-pass" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Password Awal * (min. 6 karakter)
                  </label>
                  <div className="relative">
                    <input
                      id="m-pass"
                      type={showFormPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="Buat password awal untuk member"
                      className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowFormPassword((v) => !v)}
                      aria-label={showFormPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#26332C]/60"
                    >
                      {showFormPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="m-join" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Tanggal Bergabung
                  </label>
                  <input
                    id="m-join"
                    type="date"
                    value={formJoinDate}
                    onChange={(e) => setFormJoinDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  />
                </div>
                <div>
                  <label htmlFor="m-expiry" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Masa Berlaku (Opsional)
                  </label>
                  <input
                    id="m-expiry"
                    type="date"
                    value={formExpiryDate}
                    onChange={(e) => setFormExpiryDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  />
                </div>
                <div>
                  <label htmlFor="m-status" className="block text-xs font-semibold text-[#26332C] mb-1">
                    Status Keanggotaan
                  </label>
                  <select
                    id="m-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as MembershipStatus)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="EXPIRED">EXPIRED</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="m-note" className="block text-xs font-semibold text-[#26332C] mb-1">
                  Catatan Admin
                </label>
                <textarea
                  id="m-note"
                  rows={2}
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Catatan komoditas tanaman atau riwayat layanan pelanggan"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#173D2B]/10">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#173D2B]/20 text-sm font-medium text-[#26332C] hover:bg-[#F6F5EB] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#173D2B] hover:bg-[#204E38] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : editingMember ? 'Simpan Perubahan' : 'Simpan Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Member Modal */}
      {detailMember && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-title"
        >
          <div className="bg-white rounded-2xl border border-[#173D2B]/15 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 id="member-detail-title" className="font-display text-xl font-semibold text-[#173D2B]">
                Detail Pelanggan
              </h2>
              <button
                type="button"
                onClick={() => setDetailMember(null)}
                aria-label="Tutup detail member"
                className="p-1.5 rounded-lg text-[#26332C]/60 hover:text-[#173D2B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">ID Member</dt>
                <dd className="font-mono font-semibold text-[#173D2B]">{detailMember.MEMBER_ID}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">Nama Lengkap</dt>
                <dd className="font-semibold text-[#26332C]">{detailMember.FULL_NAME}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">WhatsApp</dt>
                <dd className="font-mono">{detailMember.WHATSAPP || '-'}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">Alamat / Kota</dt>
                <dd className="text-right">
                  {[detailMember.ADDRESS, detailMember.CITY].filter(Boolean).join(', ') || '-'}
                </dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">Tanggal Bergabung</dt>
                <dd className="font-mono">{detailMember.JOIN_DATE}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">Masa Berlaku</dt>
                <dd className="font-mono">{detailMember.EXPIRY_DATE || 'Berlaku tanpa batas'}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#173D2B]/10">
                <dt className="text-[#26332C]/65">Status</dt>
                <dd>
                  <StatusCell status={detailMember.MEMBERSHIP_STATUS} />
                </dd>
              </div>
              <div className="py-2">
                <dt className="text-[#26332C]/65 mb-1">Catatan Admin</dt>
                <dd className="p-3 rounded-xl bg-[#F6F5EB] text-xs leading-relaxed">
                  {detailMember.ADMIN_NOTE || 'Tidak ada catatan khusus.'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pw-title"
        >
          <div className="bg-white rounded-2xl border border-[#173D2B]/15 max-w-md w-full p-6 shadow-xl">
            <h2 id="reset-pw-title" className="font-display text-xl font-semibold text-[#173D2B] mb-2">
              Reset Password Member
            </h2>
            <p className="text-sm text-[#26332C]/75 mb-4">
              Atur password baru untuk <strong>{resetTarget.FULL_NAME}</strong> ({resetTarget.MEMBER_ID}).
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-pw-input" className="block text-xs font-semibold text-[#26332C] mb-1">
                  Password Baru (min. 6 karakter)
                </label>
                <div className="relative">
                  <input
                    id="reset-pw-input"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-[#173D2B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#173D2B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    aria-label={showResetPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#26332C]/60"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#173D2B]/20 text-sm font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#173D2B] text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? 'Memproses...' : 'Simpan Password Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-member-title"
        >
          <div className="bg-white rounded-2xl border border-red-200 max-w-md w-full p-6 shadow-xl">
            <h2 id="del-member-title" className="font-display text-xl font-semibold text-red-900 mb-2">
              Konfirmasi Hapus Member
            </h2>
            <p className="text-sm text-[#26332C]/80 mb-5">
              Anda yakin ingin menghapus member <strong>{deleteTarget.FULL_NAME}</strong> ({deleteTarget.MEMBER_ID})?
              Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#173D2B]/20 text-sm font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDeleteMember}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus Member'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
