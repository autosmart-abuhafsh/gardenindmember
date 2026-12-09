import React from 'react';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sprout } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface LandingPageProps {
  onNavigateMemberLogin: () => void;
  onNavigateAdminLogin: () => void;
}

const SERVICES = [
  {
    num: '01',
    title: 'Jasa Racik Pupuk',
    desc: 'Formulasi pupuk terukur yang disesuaikan dengan fase tumbuh serta kebutuhan nutrisi spesifik lahan Anda.',
  },
  {
    num: '02',
    title: 'Penyedia Pupuk Berkualitas',
    desc: 'Pasokan lengkap pupuk tunggal, majemuk, organik, dan pembenah tanah terpercaya untuk kebun dan budidaya.',
  },
  {
    num: '03',
    title: 'Racikan Sesuai Masalah Tanaman',
    desc: 'Penanganan khusus untuk kendala daun menguning, keriting daun, rontok bunga, hingga perakaran lemah.',
  },
  {
    num: '04',
    title: 'Jasa Pembibitan',
    desc: 'Penyediaan serta penyiapan bibit sehat dan seragam untuk berbagai komoditas hortikultura dan hias.',
  },
  {
    num: '05',
    title: 'Pendampingan Kebutuhan Tanaman',
    desc: 'Konsultasi berkelanjutan bersama praktisi lapangan Gardenind dari persiapan tanam hingga masa panen.',
  },
];

const SPECIALIZATIONS = [
  {
    title: 'Bunga Hias',
    detail: 'Perawatan daun, pembungaan serempak, dan nutrisi media tanam pot.',
    image: '/src/assets/images/cover_bunga_porang_1796825635772.jpg',
  },
  {
    title: 'Tanaman Porang',
    detail: 'Program nutrisi fase vegetatif hingga pemadatan serta pembesaran umbi.',
    image: '/src/assets/images/cover_racik_pupuk_1796825637803.jpg',
  },
  {
    title: 'Tanaman Sayuran',
    detail: 'Keseimbangan unsur hara untuk pertumbuhan cepat dan hasil daun segar.',
    image: '/src/assets/images/cover_katalog_produk_1796825635486.jpg',
  },
  {
    title: 'Lombok Besar',
    detail: 'Pencegahan keriting daun, rontok bakal buah, dan penguatan bobot cabai.',
    image: '/src/assets/images/cover_lombok_sayuran_1796825636848.jpg',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateMemberLogin,
  onNavigateAdminLogin,
}) => {
  return (
    <div className="min-h-screen bg-[#F6F5EB] text-[#26332C] flex flex-col">
      {/* Top Bar: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#F6F5EB]/95 backdrop-blur-sm border-b border-[#173D2B]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="flex items-center gap-2.5 text-[#173D2B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#173D2B] rounded-lg"
          >
            <BrandMark className="w-8 h-8" variant="forest" />
            <span className="font-display text-lg font-semibold tracking-tight">GARDENIND</span>
          </a>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7 text-sm font-medium text-[#26332C]/80">
            <a href="#layanan" className="hover:text-[#173D2B] transition-colors whitespace-nowrap shrink-0">
              Layanan
            </a>
            <a href="#spesialisasi" className="hover:text-[#173D2B] transition-colors whitespace-nowrap shrink-0">
              Spesialisasi
            </a>
            <a href="#pengelola" className="hover:text-[#173D2B] transition-colors whitespace-nowrap shrink-0">
              Pengelola
            </a>
            <button
              type="button"
              onClick={onNavigateAdminLogin}
              className="hover:text-[#173D2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigateAdminLogin}
              className="md:hidden px-3 py-2 text-xs font-medium text-[#173D2B] hover:bg-[#173D2B]/5 rounded-lg whitespace-nowrap shrink-0"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={onNavigateMemberLogin}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#173D2B] hover:bg-[#204E38] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login Member
            </button>
          </div>
        </div>
      </header>

      <main id="beranda" className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#6A9B52] tracking-wide mb-3">
                Garden Flower Indah · Portal Keanggotaan Resmi
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl font-semibold text-[#173D2B] tracking-tight leading-[1.1] mb-4"
                style={{ textWrap: 'balance' }}
              >
                GARDENIND MEMBER HUB
              </h1>
              <p className="font-display text-xl sm:text-2xl text-[#C4A15A] font-medium mb-5">
                Your Trusted Gardening Partner.
              </p>
              <p className="text-base text-[#26332C]/85 leading-relaxed max-w-xl mb-8">
                Portal digital khusus pelanggan Gardenind untuk mengakses informasi, layanan, katalog, dan berbagai
                perpustakaan URL penting secara praktis dalam satu tempat.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-6">
                <button
                  type="button"
                  onClick={onNavigateMemberLogin}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#173D2B] hover:bg-[#204E38] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  Login Member
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onNavigateAdminLogin}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white hover:bg-[#ECEAD9]/60 text-[#173D2B] border border-[#173D2B]/20 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#6A9B52]" aria-hidden="true" />
                  Login Admin
                </button>
              </div>

              <div className="flex items-start gap-2.5 text-sm text-[#26332C]/75 pt-4 border-t border-[#173D2B]/10">
                <Lock className="w-4 h-4 text-[#C4A15A] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Keanggotaan hanya tersedia bagi pelanggan yang telah didaftarkan oleh Admin Gardenind.
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[#173D2B]/12 bg-[#173D2B]">
                <img
                  src="/src/assets/images/hero_gardenind_nursery_1796825637180.jpg"
                  alt="Kebun pembibitan dan rumah kaca bunga hias Garden Flower Indah"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Layanan Utama Section */}
        <section id="layanan" className="bg-white border-y border-[#173D2B]/10 py-14 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-medium text-[#6A9B52] mb-2">Layanan Terpadu Gardenind</p>
              <h2 className="font-display text-3xl font-semibold text-[#173D2B] tracking-tight">
                Solusi Pupuk, Racikan Khusus, dan Pembibitan
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {SERVICES.map((service) => (
                <div
                  key={service.num}
                  className="p-6 rounded-2xl bg-[#F6F5EB]/60 border border-[#173D2B]/10 flex flex-col justify-between"
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#C4A15A] tabular-nums">
                      {service.num}
                    </span>
                    <h3 className="font-display text-xl font-semibold text-[#173D2B] mt-2 mb-2.5">
                      {service.title}
                    </h3>
                    <p className="text-sm text-[#26332C]/80 leading-relaxed">{service.desc}</p>
                  </div>
                </div>
              ))}
              <div className="p-6 rounded-2xl bg-[#173D2B] text-white flex flex-col justify-between">
                <div>
                  <Sprout className="w-6 h-6 text-[#C4A15A] mb-3" aria-hidden="true" />
                  <h3 className="font-display text-xl font-semibold mb-2.5">
                    Akses Digital Member
                  </h3>
                  <p className="text-sm text-white/80 leading-relaxed">
                    Seluruh pelanggan terdaftar memperoleh kartu identitas digital serta akses langsung ke Perpustakaan URL
                    resmi Gardenind.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateMemberLogin}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#C4A15A] hover:text-[#D8BA79] transition-colors cursor-pointer self-start"
                >
                  Masuk ke Portal Member
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Spesialisasi Tanaman */}
        <section id="spesialisasi" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#6A9B52] mb-2">Pengalaman & Spesialisasi Lapangan</p>
              <h2 className="font-display text-3xl font-semibold text-[#173D2B] tracking-tight">
                Fokus Komoditas & Perawatan Tanaman
              </h2>
            </div>
            <p className="text-sm text-[#26332C]/75 max-w-md">
              Didukung pengalaman praktik lapangan untuk tanaman hias maupun komoditas budidaya produktif.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {SPECIALIZATIONS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl overflow-hidden bg-white border border-[#173D2B]/10 flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#ECEAD9] overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1">
                  <h3 className="font-display text-lg font-semibold text-[#173D2B] mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#26332C]/75 leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Profil Pengelola */}
        <section id="pengelola" className="bg-[#173D2B] text-white py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-[#C4A15A] mb-2">Garden Flower Indah — GARDENIND</p>
              <h2 className="font-display text-3xl font-semibold mb-4">
                Dikelola Langsung oleh Praktisi & Pendidik Pertanian
              </h2>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-2xl mb-6">
                Gardenind hadir untuk membangun kemitraan jangka panjang bersama pelanggan setia melalui penyediaan nutrisi
                tanaman yang tepat sasaran, pendampingan ramah, dan akses informasi digital yang tertata rapi.
              </p>
              <div className="flex flex-wrap gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#6A9B52] shrink-0" aria-hidden="true" />
                  <span className="font-semibold">Indah Nilasari, S.Pd.</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#6A9B52] shrink-0" aria-hidden="true" />
                  <span className="font-semibold">Agus Supaat, S.Pd.</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white/5 border border-white/15 rounded-2xl p-6">
              <h3 className="font-display text-xl font-semibold text-[#C4A15A] mb-2">
                Sudah Terdaftar Sebagai Member?
              </h3>
              <p className="text-sm text-white/80 leading-relaxed mb-5">
                Gunakan ID Member (contoh: <span className="font-mono">GDI-2026-0001</span>) dan kata sandi yang
                diberikan oleh Admin Gardenind untuk masuk.
              </p>
              <button
                type="button"
                onClick={onNavigateMemberLogin}
                className="w-full py-3 px-5 bg-[#6A9B52] hover:bg-[#54803E] text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                Masuk Portal Member
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#F6F5EB] border-t border-[#173D2B]/10 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#26332C]/70">
          <span>© 2026 Gardenind — Garden Flower Indah. Hak cipta dilindungi.</span>
          <span>Portal Keanggotaan Resmi Pelanggan Terdaftar</span>
        </div>
      </footer>
    </div>
  );
};
