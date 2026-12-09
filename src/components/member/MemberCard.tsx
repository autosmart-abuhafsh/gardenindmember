import React from 'react';
import { Award, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { PublicUser } from '../../types/gardenind';
import { BrandMark } from '../BrandMark';

interface MemberCardProps {
  member: PublicUser;
}

export const MemberCard: React.FC<MemberCardProps> = ({ member }) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#173D2B]">
          Kartu Identitas Digital Member
        </h1>
        <p className="text-sm text-[#26332C]/75 mt-1">
          Identitas resmi pelanggan terdaftar Garden Flower Indah — Gardenind.
        </p>
      </div>

      <div className="max-w-xl">
        {/* Exclusive Botanical Membership Card */}
        <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] text-white p-6 sm:p-8 border border-[#C4A15A]/50 shadow-lg">
          {/* Subtle geometric botanical ornament */}
          <div
            className="absolute -right-12 -top-12 w-48 h-48 rounded-full border border-[#C4A15A]/15 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -right-4 -top-4 w-32 h-32 rounded-full border border-[#C4A15A]/20 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 mb-8">
            <div className="flex items-center gap-3">
              <BrandMark className="w-11 h-11 shrink-0" variant="gold" />
              <div>
                <div className="font-display text-xl font-semibold tracking-tight text-white">
                  GARDENIND
                </div>
                <div className="text-xs text-[#C4A15A] font-medium">
                  Garden Flower Indah
                </div>
              </div>
            </div>

            <div className="sm:text-right">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4A15A] whitespace-nowrap">
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>PELANGGAN SETIA</span>
              </div>
              <div className="text-[11px] text-white/65 mt-0.5">Official Digital Card</div>
            </div>
          </div>

          <div className="relative space-y-5">
            <div>
              <div className="text-xs text-white/65">Nama Member</div>
              <div className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight mt-0.5">
                {member.FULL_NAME}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-white/15">
              <div>
                <div className="text-xs text-white/60">ID Member</div>
                <div className="font-mono text-sm font-semibold text-[#C4A15A] mt-0.5 tabular-nums">
                  {member.MEMBER_ID}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/60">Tanggal Bergabung</div>
                <div className="font-mono text-sm text-white mt-0.5 tabular-nums">
                  {member.JOIN_DATE}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-xs text-white/60">Status Keanggotaan</div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6A9B52] mt-0.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{member.MEMBERSHIP_STATUS}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 p-4 rounded-2xl bg-white border border-[#173D2B]/10 flex items-start gap-3 text-xs text-[#26332C]/80 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#6A9B52] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            Tunjukkan ID Member (<span className="font-mono font-semibold">{member.MEMBER_ID}</span>) saat melakukan
            pemesanan pupuk, konsultasi racik pupuk khusus, atau pemesanan bibit kepada pengelola Gardenind.
          </div>
        </div>
      </div>
    </div>
  );
};
