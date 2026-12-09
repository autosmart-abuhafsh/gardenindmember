import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardStats,
  computeEffectiveMemberStatus,
  DEFAULT_CATEGORIES,
  filterAndSortUrls,
  generateNextMemberId,
  isValidHttpUrl,
  safeMigrateDatabase,
} from './gardenindLogic';
import type { GardenindDatabase, UrlLibraryRecord, UserRecord } from '../types/gardenind';

test('generateNextMemberId increments sequentially and prevents duplicates after gaps', () => {
  assert.equal(generateNextMemberId([]), 'GDI-2026-0001');
  assert.equal(generateNextMemberId(['GDI-2026-0001', 'GDI-2026-0002']), 'GDI-2026-0003');
  assert.equal(generateNextMemberId(['GDI-2026-0001', 'GDI-2026-0005']), 'GDI-2026-0006');
  assert.equal(generateNextMemberId(['GDI-2025-0099'], 2026), 'GDI-2026-0001');
});

test('isValidHttpUrl allows only http and https protocols', () => {
  assert.equal(isValidHttpUrl('https://gardenind.id/katalog'), true);
  assert.equal(isValidHttpUrl('http://example.com/form'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidHttpUrl('not-a-url'), false);
  assert.equal(isValidHttpUrl(''), false);
});

test('computeEffectiveMemberStatus marks expired dates as EXPIRED and leaves blank expiry as ACTIVE', () => {
  const now = new Date('2026-12-09T10:00:00Z');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'ACTIVE', EXPIRY_DATE: '' }, now), 'ACTIVE');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'ACTIVE', EXPIRY_DATE: '2026-12-31' }, now), 'ACTIVE');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'ACTIVE', EXPIRY_DATE: '2026-12-01' }, now), 'EXPIRED');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'INACTIVE', EXPIRY_DATE: '' }, now), 'INACTIVE');
});

test('filterAndSortUrls filters by active status, category, and search query', () => {
  const urls: UrlLibraryRecord[] = [
    {
      URL_ID: 'URL-001',
      TITLE: 'Katalog Produk Gardenind',
      CATEGORY_ID: 'CAT-001',
      SHORT_DESCRIPTION: 'Produk pupuk dan perawatan.',
      FULL_DESCRIPTION: 'Detail lengkap.',
      DESTINATION_URL: 'https://gardenind.id/katalog',
      PREVIEW_URL: '',
      COVER_IMAGE: '',
      ICON: 'Package',
      PUBLICATION_STATUS: 'ACTIVE',
      DISPLAY_ORDER: 2,
      CREATED_AT: '2026-12-01T00:00:00Z',
      UPDATED_AT: '2026-12-01T00:00:00Z',
    },
    {
      URL_ID: 'URL-002',
      TITLE: 'Panduan Porang Draft',
      CATEGORY_ID: 'CAT-007',
      SHORT_DESCRIPTION: 'Draft internal.',
      FULL_DESCRIPTION: 'Belum rilis.',
      DESTINATION_URL: 'https://gardenind.id/porang',
      PREVIEW_URL: '',
      COVER_IMAGE: '',
      ICON: 'Leaf',
      PUBLICATION_STATUS: 'DRAFT',
      DISPLAY_ORDER: 1,
      CREATED_AT: '2026-12-05T00:00:00Z',
      UPDATED_AT: '2026-12-05T00:00:00Z',
    },
    {
      URL_ID: 'URL-003',
      TITLE: 'Racik Pupuk Lombok Besar',
      CATEGORY_ID: 'CAT-009',
      SHORT_DESCRIPTION: 'Solusi daun keriting lombok.',
      FULL_DESCRIPTION: 'Detail racikan.',
      DESTINATION_URL: 'https://gardenind.id/lombok',
      PREVIEW_URL: '',
      COVER_IMAGE: '',
      ICON: 'Flame',
      PUBLICATION_STATUS: 'ACTIVE',
      DISPLAY_ORDER: 1,
      CREATED_AT: '2026-12-03T00:00:00Z',
      UPDATED_AT: '2026-12-03T00:00:00Z',
    },
  ];

  const activeOnly = filterAndSortUrls(urls, { onlyActive: true, sortBy: 'order' });
  assert.equal(activeOnly.length, 2);
  assert.equal(activeOnly[0].URL_ID, 'URL-003');

  const searchLombok = filterAndSortUrls(urls, { search: 'lombok', onlyActive: true });
  assert.equal(searchLombok.length, 1);
  assert.equal(searchLombok[0].URL_ID, 'URL-003');

  const adminAll = filterAndSortUrls(urls, { onlyActive: false });
  assert.equal(adminAll.length, 3);
});

test('safeMigrateDatabase preserves existing members and passwords without duplication', () => {
  const existingUser: UserRecord = {
    ID: 'USR-001',
    MEMBER_ID: 'GDI-2026-0001',
    FULL_NAME: 'Budi Santoso',
    PASSWORD_HASH: 'existing-hash',
    PASSWORD_SALT: 'existing-salt',
    WHATSAPP: '08123456789',
    ADDRESS: 'Jl. Melati No. 5',
    CITY: 'Malang',
    USER_ROLE: 'MEMBER',
    MEMBERSHIP_STATUS: 'ACTIVE',
    JOIN_DATE: '2026-01-15',
    EXPIRY_DATE: '',
    ADMIN_NOTE: 'Pelanggan setia',
    LAST_LOGIN: '',
    CREATED_AT: '2026-01-15T00:00:00Z',
    UPDATED_AT: '2026-01-15T00:00:00Z',
  };

  const partialDb: Partial<GardenindDatabase> = {
    USERS: [existingUser],
    CATEGORIES: [],
  };

  const firstRun = safeMigrateDatabase(partialDb, '2026-12-09T00:00:00Z');
  assert.equal(firstRun.db.USERS.length, 1);
  assert.equal(firstRun.db.USERS[0].PASSWORD_HASH, 'existing-hash');
  assert.equal(firstRun.addedCategories, DEFAULT_CATEGORIES.length);
  assert.equal(firstRun.db.CATEGORIES.length, 13);

  const secondRun = safeMigrateDatabase(firstRun.db, '2026-12-09T01:00:00Z');
  assert.equal(secondRun.db.USERS.length, 1);
  assert.equal(secondRun.addedCategories, 0);
  assert.equal(secondRun.addedSettings, 0);
  assert.equal(secondRun.db.CATEGORIES.length, 13);
});

test('computeDashboardStats tallies member statuses and library counts accurately', () => {
  const users: UserRecord[] = [
    { ID: 'A', MEMBER_ID: 'ADMIN-01', FULL_NAME: 'Admin', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'ADMIN', MEMBERSHIP_STATUS: 'ACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
    { ID: '1', MEMBER_ID: 'GDI-2026-0001', FULL_NAME: 'M1', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'MEMBER', MEMBERSHIP_STATUS: 'ACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
    { ID: '2', MEMBER_ID: 'GDI-2026-0002', FULL_NAME: 'M2', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'MEMBER', MEMBERSHIP_STATUS: 'INACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
    { ID: '3', MEMBER_ID: 'GDI-2026-0003', FULL_NAME: 'M3', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'MEMBER', MEMBERSHIP_STATUS: 'ACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '2026-02-01', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
  ];
  const stats = computeDashboardStats(users, [], [], 2, new Date('2026-12-09T00:00:00Z'));
  assert.equal(stats.totalMembers, 3);
  assert.equal(stats.activeMembers, 1);
  assert.equal(stats.inactiveMembers, 1);
  assert.equal(stats.expiredMembers, 1);
  assert.equal(stats.activeAnnouncements, 2);
});

import { isValidGasWebAppUrl, maskGasUrl } from './gardenindLogic';

test('isValidGasWebAppUrl enforces HTTPS and official Google Apps Script hostnames only', () => {
  assert.equal(
    isValidGasWebAppUrl('https://script.google.com/macros/s/AKfycbx1234567890/exec'),
    true,
  );
  assert.equal(
    isValidGasWebAppUrl('https://script.googleusercontent.com/macros/echo?user_content_key=abc'),
    true,
  );
  assert.equal(isValidGasWebAppUrl('http://script.google.com/macros/s/AKfy/exec'), false);
  assert.equal(isValidGasWebAppUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isValidGasWebAppUrl('https://evil.example.com/macros/s/abc/exec'), false);
  assert.equal(isValidGasWebAppUrl(''), false);

  const masked = maskGasUrl('https://script.google.com/macros/s/AKfycbx9876543210/exec');
  assert.equal(masked, 'https://script.google.com/macros/s/AKfycb•••••/exec');
});
