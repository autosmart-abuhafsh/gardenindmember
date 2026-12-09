import React from 'react';
import {
  Beaker,
  BookOpen,
  Carrot,
  ClipboardList,
  Flame,
  FlaskConical,
  Flower2,
  Folder,
  Info,
  Leaf,
  Link2,
  MessageSquareHeart,
  Package,
  Sprout,
} from 'lucide-react';

export const COVER_PRESETS = [
  { label: 'Katalog Produk & Pupuk', path: '/src/assets/images/cover_katalog_produk_1796825635486.jpg' },
  { label: 'Jasa Racik Pupuk', path: '/src/assets/images/cover_racik_pupuk_1796825637803.jpg' },
  { label: 'Bunga Hias & Porang', path: '/src/assets/images/cover_bunga_porang_1796825635772.jpg' },
  { label: 'Lombok Besar & Sayuran', path: '/src/assets/images/cover_lombok_sayuran_1796825636848.jpg' },
  { label: 'Nursery Gardenind', path: '/src/assets/images/hero_gardenind_nursery_1796825637180.jpg' },
];

export const ICON_OPTIONS = [
  'Package',
  'FlaskConical',
  'Beaker',
  'MessageSquareHeart',
  'Sprout',
  'Flower2',
  'Leaf',
  'Carrot',
  'Flame',
  'ClipboardList',
  'BookOpen',
  'Info',
  'Folder',
  'Link',
];

export const BotanicalIcon: React.FC<{ name?: string; className?: string }> = ({ name = 'Link', className = 'w-5 h-5' }) => {
  switch (name) {
    case 'Package':
      return <Package className={className} aria-hidden="true" />;
    case 'FlaskConical':
      return <FlaskConical className={className} aria-hidden="true" />;
    case 'Beaker':
      return <Beaker className={className} aria-hidden="true" />;
    case 'MessageSquareHeart':
      return <MessageSquareHeart className={className} aria-hidden="true" />;
    case 'Sprout':
      return <Sprout className={className} aria-hidden="true" />;
    case 'Flower2':
      return <Flower2 className={className} aria-hidden="true" />;
    case 'Leaf':
      return <Leaf className={className} aria-hidden="true" />;
    case 'Carrot':
      return <Carrot className={className} aria-hidden="true" />;
    case 'Flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'ClipboardList':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'BookOpen':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Info':
      return <Info className={className} aria-hidden="true" />;
    case 'Folder':
      return <Folder className={className} aria-hidden="true" />;
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
};
