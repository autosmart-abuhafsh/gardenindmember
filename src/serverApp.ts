import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from './lib/authCrypto';
import { loadDatabase, sanitizeUser, saveDatabase, withDbLock } from './lib/dbStore';
import { getGasConfigStatus, pingGasServer } from './lib/gasBridge';
import {
  computeDashboardStats,
  computeEffectiveMemberStatus,
  filterAndSortUrls,
  generateNextMemberId,
  generateSequentialCode,
  isValidCoverAssetOrUrl,
  isValidHttpUrl,
  safeMigrateDatabase,
} from './lib/gardenindLogic';
import type {
  ActivityLogRecord,
  AnnouncementRecord,
  CategoryRecord,
  GardenindDatabase,
  MembershipStatus,
  PublicationStatus,
  UrlLibraryRecord,
  UserRecord,
} from './types/gardenind';

const revokedTokens = new Set<string>();
const failedLoginMap = new Map<string, { count: number; lockedUntil: number }>();

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

interface AuthedRequest extends Request {
  authUser?: UserRecord;
  authToken?: string;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(key: string): { allowed: boolean; minutesLeft?: number } {
  const entry = failedLoginMap.get(key);
  if (!entry) return { allowed: true };
  if (Date.now() < entry.lockedUntil) {
    const minutesLeft = Math.max(1, Math.ceil((entry.lockedUntil - Date.now()) / 60000));
    return { allowed: false, minutesLeft };
  }
  if (entry.lockedUntil > 0 && Date.now() >= entry.lockedUntil) {
    failedLoginMap.delete(key);
  }
  return { allowed: true };
}

function recordFailedAttempt(key: string): number {
  const current = failedLoginMap.get(key) || { count: 0, lockedUntil: 0 };
  const nextCount = current.count + 1;
  const lockedUntil = nextCount >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
  failedLoginMap.set(key, { count: nextCount, lockedUntil });
  return Math.max(0, MAX_LOGIN_ATTEMPTS - nextCount);
}

function clearFailedAttempts(key: string): void {
  failedLoginMap.delete(key);
}

function getSessionDurationMs(db: GardenindDatabase): number {
  const setting = db.SETTINGS.find((s) => s.SETTING_KEY === 'SESSION_EXPIRY_HOURS');
  const hours = Number.parseFloat(setting?.SETTING_VALUE || '24');
  const validHours = Number.isFinite(hours) && hours >= 1 && hours <= 720 ? hours : 24;
  return validHours * 60 * 60 * 1000;
}

function appendActivityLog(
  db: GardenindDatabase,
  user: Pick<UserRecord, 'ID' | 'MEMBER_ID'>,
  activityType: string,
  activityDetail: string,
  targetId = '',
): void {
  const logId = generateSequentialCode(
    db.ACTIVITY_LOG.map((l) => l.LOG_ID),
    'LOG-',
    4,
  );
  const entry: ActivityLogRecord = {
    LOG_ID: logId,
    USER_ID: user.ID,
    MEMBER_ID: user.MEMBER_ID,
    ACTIVITY_TYPE: activityType,
    ACTIVITY_DETAIL: activityDetail,
    TARGET_ID: targetId,
    TIMESTAMP: new Date().toISOString(),
  };
  db.ACTIVITY_LOG.unshift(entry);
  if (db.ACTIVITY_LOG.length > 500) {
    db.ACTIVITY_LOG = db.ACTIVITY_LOG.slice(0, 500);
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token || revokedTokens.has(token)) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
      return;
    }

    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesi login telah kedaluwarsa. Silakan login kembali.' });
      return;
    }

    const db = await loadDatabase();
    let user = db.USERS.find((u) => u.ID === payload.uid);

    const envPass = process.env.GARDENIND_ADMIN_PASSCODE?.trim();
    const envAdminId = (process.env.GARDENIND_ADMIN_ID?.trim() || 'ADMIN-GDI-01').toUpperCase();
    if (!user && envPass && payload.uid === 'ENV-ADMIN' && payload.role === 'ADMIN') {
      user = {
        ID: 'ENV-ADMIN',
        MEMBER_ID: envAdminId,
        FULL_NAME: 'Administrator Gardenind',
        PASSWORD_HASH: '',
        PASSWORD_SALT: '',
        WHATSAPP: '',
        ADDRESS: 'Garden Flower Indah',
        CITY: 'Indonesia',
        USER_ROLE: 'ADMIN',
        MEMBERSHIP_STATUS: 'ACTIVE',
        JOIN_DATE: '2026-01-01',
        EXPIRY_DATE: '',
        ADMIN_NOTE: 'Admin terkonfigurasi via environment.',
        LAST_LOGIN: new Date().toISOString(),
        CREATED_AT: '2026-01-01T00:00:00.000Z',
        UPDATED_AT: new Date().toISOString(),
      };
    }

    if (!user) {
      res.status(401).json({ error: 'Akun tidak ditemukan atau telah dihapus.' });
      return;
    }

    if (user.USER_ROLE === 'MEMBER') {
      const effective = computeEffectiveMemberStatus(user);
      if (effective !== 'ACTIVE') {
        res.status(403).json({
          error: `Status keanggotaan Anda (${effective}). Hubungi Admin Gardenind untuk aktivasi.`,
        });
        return;
      }
    } else if (user.MEMBERSHIP_STATUS !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun Admin tidak aktif.' });
      return;
    }

    req.authUser = user;
    req.authToken = token;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Gagal memverifikasi sesi login.' });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.USER_ROLE !== 'ADMIN') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus untuk Admin Gardenind.' });
    return;
  }
  next();
}

function requireMember(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.USER_ROLE !== 'MEMBER') {
    res.status(403).json({ error: 'Akses khusus halaman Member.' });
    return;
  }
  next();
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // ---------- PUBLIC INFO & AUTH ROUTES ----------

  app.get('/api/health', (_req, res) => {
    const gas = getGasConfigStatus();
    res.json({
      ok: true,
      storageMode: gas.configured ? 'google-apps-script' : process.env.VERCEL ? 'vercel-tmp' : 'local-json',
    });
  });

  app.get('/api/public/info', async (_req, res) => {
    try {
      const db = await loadDatabase();
      const settingsMap: Record<string, string> = {};
      for (const s of db.SETTINGS) {
        settingsMap[s.SETTING_KEY] = s.SETTING_VALUE;
      }
      res.json({
        businessName: settingsMap.BUSINESS_NAME || 'Gardenind — Garden Flower Indah',
        tagline: settingsMap.BUSINESS_TAGLINE || 'Your Trusted Gardening Partner.',
        ownerNames: settingsMap.OWNER_NAMES || 'Indah Nilasari, S.Pd. & Agus Supaat, S.Pd.',
        whatsappContact: settingsMap.WHATSAPP_CONTACT || '',
      });
    } catch (err) {
      console.error('Public info error:', err);
      res.status(500).json({ error: 'Gagal memuat informasi portal.' });
    }
  });

  app.get('/api/auth/admin/status', async (_req, res) => {
    try {
      const envPass = process.env.GARDENIND_ADMIN_PASSCODE?.trim();
      const db = await loadDatabase();
      const hasStoredAdmin = db.USERS.some((u) => u.USER_ROLE === 'ADMIN');
      res.json({
        configuredViaEnv: Boolean(envPass),
        needsInitialSetup: !envPass && !hasStoredAdmin,
      });
    } catch (err) {
      console.error('Admin status error:', err);
      res.status(500).json({ error: 'Gagal memeriksa status Admin.' });
    }
  });

  app.post('/api/auth/admin/setup', async (req, res) => {
    try {
      const envPass = process.env.GARDENIND_ADMIN_PASSCODE?.trim();
      if (envPass) {
        res.status(409).json({ error: 'Admin sudah dikonfigurasi melalui secret environment.' });
        return;
      }

      const adminIdRaw = String(req.body?.adminId || 'ADMIN-GDI-01').trim().toUpperCase();
      const fullName = String(req.body?.fullName || '').trim();
      const password = String(req.body?.password || '');

      if (!adminIdRaw || adminIdRaw.length < 4) {
        res.status(400).json({ error: 'ID Admin minimal 4 karakter.' });
        return;
      }
      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Nama pengelola wajib diisi.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password Admin minimal 6 karakter.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const existingAdmin = db.USERS.some((u) => u.USER_ROLE === 'ADMIN');
        if (existingAdmin) {
          return { conflict: true as const };
        }
        if (db.USERS.some((u) => u.MEMBER_ID.toUpperCase() === adminIdRaw)) {
          return { duplicateId: true as const };
        }

        const nowIso = new Date().toISOString();
        const { hash, salt } = hashPassword(password);
        const adminUser: UserRecord = {
          ID: 'USR-ADMIN-01',
          MEMBER_ID: adminIdRaw,
          FULL_NAME: fullName,
          PASSWORD_HASH: hash,
          PASSWORD_SALT: salt,
          WHATSAPP: '',
          ADDRESS: 'Garden Flower Indah',
          CITY: 'Indonesia',
          USER_ROLE: 'ADMIN',
          MEMBERSHIP_STATUS: 'ACTIVE',
          JOIN_DATE: nowIso.slice(0, 10),
          EXPIRY_DATE: '',
          ADMIN_NOTE: 'Admin utama Gardenind Member Hub.',
          LAST_LOGIN: nowIso,
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };
        db.USERS.push(adminUser);
        appendActivityLog(db, adminUser, 'ADMIN_SETUP', `Aktivasi awal akun Admin (${adminIdRaw}).`, adminUser.ID);
        await saveDatabase(db);

        const exp = Date.now() + getSessionDurationMs(db);
        const token = signSessionToken({
          uid: adminUser.ID,
          memberId: adminUser.MEMBER_ID,
          role: 'ADMIN',
          exp,
        });

        return {
          conflict: false as const,
          duplicateId: false as const,
          token,
          user: sanitizeUser(adminUser),
          expiresAt: new Date(exp).toISOString(),
        };
      });

      if (result.conflict) {
        res.status(409).json({ error: 'Akun Admin pertama sudah pernah diaktifkan.' });
        return;
      }
      if (result.duplicateId) {
        res.status(400).json({ error: 'ID tersebut sudah digunakan.' });
        return;
      }

      res.status(201).json({
        token: result.token,
        user: result.user,
        expiresAt: result.expiresAt,
      });
    } catch (err) {
      console.error('Admin setup error:', err);
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi Admin awal.' });
    }
  });

  app.post('/api/auth/admin/login', async (req, res) => {
    try {
      const adminId = String(req.body?.adminId || '').trim().toUpperCase();
      const password = String(req.body?.password || '');

      if (!adminId || !password) {
        res.status(400).json({ error: 'ID Admin dan Password wajib diisi.' });
        return;
      }

      const rateKey = `admin:${getClientIp(req)}:${adminId}`;
      const rate = checkRateLimit(rateKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rate.minutesLeft} menit.`,
        });
        return;
      }

      const envPass = process.env.GARDENIND_ADMIN_PASSCODE?.trim();
      const envAdminId = (process.env.GARDENIND_ADMIN_ID?.trim() || 'ADMIN-GDI-01').toUpperCase();

      const result = await withDbLock(async () => {
        const db = await loadDatabase();
        const nowIso = new Date().toISOString();

        if (envPass) {
          const idMatches = adminId === envAdminId;
          const passMatches = password === envPass;
          if (idMatches && passMatches) {
            const envUser: UserRecord = {
              ID: 'ENV-ADMIN',
              MEMBER_ID: envAdminId,
              FULL_NAME: 'Administrator Gardenind',
              PASSWORD_HASH: '',
              PASSWORD_SALT: '',
              WHATSAPP: '',
              ADDRESS: 'Garden Flower Indah',
              CITY: 'Indonesia',
              USER_ROLE: 'ADMIN',
              MEMBERSHIP_STATUS: 'ACTIVE',
              JOIN_DATE: '2026-01-01',
              EXPIRY_DATE: '',
              ADMIN_NOTE: 'Admin Environment',
              LAST_LOGIN: nowIso,
              CREATED_AT: '2026-01-01T00:00:00.000Z',
              UPDATED_AT: nowIso,
            };
            appendActivityLog(db, envUser, 'LOGIN_ADMIN', `Login Admin berhasil (${envAdminId}).`, envUser.ID);
            await saveDatabase(db);
            const exp = Date.now() + getSessionDurationMs(db);
            return {
              ok: true as const,
              token: signSessionToken({ uid: envUser.ID, memberId: envUser.MEMBER_ID, role: 'ADMIN', exp }),
              user: sanitizeUser(envUser),
              expiresAt: new Date(exp).toISOString(),
            };
          }
          return { ok: false as const, reason: 'ID Admin atau Password salah.' };
        }

        const adminUser = db.USERS.find(
          (u) => u.USER_ROLE === 'ADMIN' && u.MEMBER_ID.toUpperCase() === adminId,
        );
        if (!adminUser) {
          return { ok: false as const, reason: 'ID Admin atau Password salah.' };
        }
        if (adminUser.MEMBERSHIP_STATUS !== 'ACTIVE') {
          return { ok: false as const, reason: 'Akun Admin sedang dinonaktifkan.' };
        }
        if (!verifyPassword(password, adminUser.PASSWORD_HASH, adminUser.PASSWORD_SALT)) {
          return { ok: false as const, reason: 'ID Admin atau Password salah.' };
        }

        adminUser.LAST_LOGIN = nowIso;
        adminUser.UPDATED_AT = nowIso;
        appendActivityLog(db, adminUser, 'LOGIN_ADMIN', `Login Admin berhasil (${adminUser.MEMBER_ID}).`, adminUser.ID);
        await saveDatabase(db);

        const exp = Date.now() + getSessionDurationMs(db);
        return {
          ok: true as const,
          token: signSessionToken({ uid: adminUser.ID, memberId: adminUser.MEMBER_ID, role: 'ADMIN', exp }),
          user: sanitizeUser(adminUser),
          expiresAt: new Date(exp).toISOString(),
        };
      });

      if (!result.ok) {
        const remaining = recordFailedAttempt(rateKey);
        const suffix = remaining > 0 ? ` (Sisa percobaan: ${remaining})` : ' (Akun dikunci sementara 15 menit)';
        res.status(401).json({ error: `${result.reason}${suffix}` });
        return;
      }

      clearFailedAttempts(rateKey);
      res.json({ token: result.token, user: result.user, expiresAt: result.expiresAt });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memproses login Admin.' });
    }
  });

  app.post('/api/auth/member/login', async (req, res) => {
    try {
      const memberId = String(req.body?.memberId || '').trim().toUpperCase();
      const password = String(req.body?.password || '');

      if (!memberId || !password) {
        res.status(400).json({ error: 'ID Member dan Password wajib diisi.' });
        return;
      }

      const rateKey = `member:${getClientIp(req)}:${memberId}`;
      const rate = checkRateLimit(rateKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rate.minutesLeft} menit.`,
        });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase();
        const member = db.USERS.find(
          (u) => u.USER_ROLE === 'MEMBER' && u.MEMBER_ID.toUpperCase() === memberId,
        );

        if (!member || !verifyPassword(password, member.PASSWORD_HASH, member.PASSWORD_SALT)) {
          return { ok: false as const, status: 401, reason: 'ID Member atau Password tidak sesuai.' };
        }

        const effectiveStatus = computeEffectiveMemberStatus(member);
        if (effectiveStatus !== 'ACTIVE') {
          if (effectiveStatus === 'EXPIRED' && member.MEMBERSHIP_STATUS === 'ACTIVE') {
            member.MEMBERSHIP_STATUS = 'EXPIRED';
            member.UPDATED_AT = new Date().toISOString();
            await saveDatabase(db);
          }
          const statusMsgMap: Record<MembershipStatus, string> = {
            ACTIVE: '',
            INACTIVE: 'Akun keanggotaan Anda sedang NONAKTIF. Silakan hubungi Admin Gardenind.',
            EXPIRED: 'Masa berlaku keanggotaan Anda telah KEDALUWARSA. Silakan hubungi Admin Gardenind untuk perpanjangan.',
            SUSPENDED: 'Akun keanggotaan Anda sedang DITANGGUHKAN. Silakan hubungi Admin Gardenind.',
          };
          return { ok: false as const, status: 403, reason: statusMsgMap[effectiveStatus] };
        }

        const nowIso = new Date().toISOString();
        member.LAST_LOGIN = nowIso;
        member.UPDATED_AT = nowIso;
        appendActivityLog(db, member, 'LOGIN_MEMBER', `Member ${member.FULL_NAME} masuk ke portal.`, member.ID);
        await saveDatabase(db);

        const exp = Date.now() + getSessionDurationMs(db);
        return {
          ok: true as const,
          token: signSessionToken({ uid: member.ID, memberId: member.MEMBER_ID, role: 'MEMBER', exp }),
          user: sanitizeUser(member),
          expiresAt: new Date(exp).toISOString(),
        };
      });

      if (!result.ok) {
        if (result.status === 401) {
          const remaining = recordFailedAttempt(rateKey);
          const suffix = remaining > 0 ? ` (Sisa percobaan: ${remaining})` : ' (Dibatasi sementara 15 menit)';
          res.status(401).json({ error: `${result.reason}${suffix}` });
        } else {
          res.status(result.status).json({ error: result.reason });
        }
        return;
      }

      clearFailedAttempts(rateKey);
      res.json({ token: result.token, user: result.user, expiresAt: result.expiresAt });
    } catch (err) {
      console.error('Member login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memproses login Member.' });
    }
  });

  app.get('/api/auth/session', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
    if (req.authToken) {
      revokedTokens.add(req.authToken);
    }
    await withDbLock(async () => {
      const db = await loadDatabase();
      if (req.authUser) {
        appendActivityLog(db, req.authUser, 'LOGOUT', `${req.authUser.USER_ROLE} keluar dari portal.`, req.authUser.ID);
        await saveDatabase(db);
      }
    });
    res.json({ ok: true });
  });

  // ---------- MEMBER ROUTES ----------

  app.get('/api/member/dashboard', requireAuth, requireMember, async (req: AuthedRequest, res) => {
    try {
      const db = await loadDatabase();
      const activeUrls = filterAndSortUrls(db.URL_LIBRARY, { onlyActive: true, sortBy: 'order' });
      const activeCategories = db.CATEGORIES.filter((c) => c.STATUS === 'ACTIVE').sort(
        (a, b) => a.DISPLAY_ORDER - b.DISPLAY_ORDER,
      );
      const activeAnnouncements = db.ANNOUNCEMENTS.filter((a) => a.STATUS === 'ACTIVE').sort(
        (a, b) => new Date(b.PUBLICATION_DATE).getTime() - new Date(a.PUBLICATION_DATE).getTime(),
      );

      res.json({
        member: sanitizeUser(req.authUser!),
        summary: {
          totalActiveUrls: activeUrls.length,
          totalActiveCategories: activeCategories.length,
          totalAnnouncements: activeAnnouncements.length,
        },
        categories: activeCategories,
        urls: activeUrls,
        announcements: activeAnnouncements,
      });
    } catch (err) {
      console.error('Member dashboard error:', err);
      res.status(500).json({ error: 'Gagal memuat data portal member.' });
    }
  });

  app.post('/api/member/change-password', requireAuth, requireMember, async (req: AuthedRequest, res) => {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');

      if (!currentPassword || !newPassword) {
        res.status(400).json({ error: 'Password saat ini dan password baru wajib diisi.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === req.authUser!.ID && u.USER_ROLE === 'MEMBER');
        if (!member) {
          return { ok: false as const, status: 404, error: 'Data member tidak ditemukan.' };
        }
        if (!verifyPassword(currentPassword, member.PASSWORD_HASH, member.PASSWORD_SALT)) {
          return { ok: false as const, status: 400, error: 'Password saat ini tidak sesuai.' };
        }
        const { hash, salt } = hashPassword(newPassword);
        member.PASSWORD_HASH = hash;
        member.PASSWORD_SALT = salt;
        member.UPDATED_AT = new Date().toISOString();
        appendActivityLog(db, member, 'CHANGE_PASSWORD', `Member ${member.MEMBER_ID} mengubah password sendiri.`, member.ID);
        await saveDatabase(db);
        return { ok: true as const };
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true, message: 'Password berhasil diperbarui.' });
    } catch (err) {
      console.error('Change password error:', err);
      res.status(500).json({ error: 'Gagal memperbarui password.' });
    }
  });

  // ---------- ADMIN ROUTES ----------

  app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const activeAnn = db.ANNOUNCEMENTS.filter((a) => a.STATUS === 'ACTIVE').length;
      const stats = computeDashboardStats(db.USERS, db.URL_LIBRARY, db.CATEGORIES, activeAnn);
      res.json({
        stats,
        recentLogs: db.ACTIVITY_LOG.slice(0, 20),
      });
    } catch (err) {
      console.error('Admin overview error:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan Admin.' });
    }
  });

  // Admin: Members CRUD
  app.get('/api/admin/members', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const members = db.USERS.filter((u) => u.USER_ROLE === 'MEMBER')
        .map((m) => ({
          ...sanitizeUser(m),
          MEMBERSHIP_STATUS: computeEffectiveMemberStatus(m),
        }))
        .sort((a, b) => a.MEMBER_ID.localeCompare(b.MEMBER_ID));
      res.json({ members });
    } catch (err) {
      console.error('Get members error:', err);
      res.status(500).json({ error: 'Gagal memuat daftar member.' });
    }
  });

  app.get('/api/admin/members/next-id', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const nextId = generateNextMemberId(db.USERS.map((u) => u.MEMBER_ID));
      res.json({ nextId });
    } catch (err) {
      console.error('Next member ID error:', err);
      res.status(500).json({ error: 'Gagal menghasilkan ID member berikutnya.' });
    }
  });

  app.post('/api/admin/members', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const fullName = String(req.body?.FULL_NAME || '').trim();
      const customMemberId = String(req.body?.MEMBER_ID || '').trim().toUpperCase();
      const whatsapp = String(req.body?.WHATSAPP || '').trim();
      const address = String(req.body?.ADDRESS || '').trim();
      const city = String(req.body?.CITY || '').trim();
      const password = String(req.body?.PASSWORD || '');
      const joinDate = String(req.body?.JOIN_DATE || new Date().toISOString().slice(0, 10)).trim();
      const expiryDate = String(req.body?.EXPIRY_DATE || '').trim();
      const status = (String(req.body?.MEMBERSHIP_STATUS || 'ACTIVE').toUpperCase() as MembershipStatus);
      const adminNote = String(req.body?.ADMIN_NOTE || '').trim();

      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Nama lengkap member wajib diisi.' });
        return;
      }
      if (!password || password.length < 6) {
        res.status(400).json({ error: 'Password awal minimal 6 karakter.' });
        return;
      }
      if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Status member tidak valid.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const memberId = customMemberId || generateNextMemberId(db.USERS.map((u) => u.MEMBER_ID));

        if (db.USERS.some((u) => u.MEMBER_ID.toUpperCase() === memberId)) {
          return { duplicate: true as const };
        }

        const id = generateSequentialCode(
          db.USERS.map((u) => u.ID),
          'USR-',
          4,
        );
        const nowIso = new Date().toISOString();
        const { hash, salt } = hashPassword(password);

        const newUser: UserRecord = {
          ID: id,
          MEMBER_ID: memberId,
          FULL_NAME: fullName,
          PASSWORD_HASH: hash,
          PASSWORD_SALT: salt,
          WHATSAPP: whatsapp,
          ADDRESS: address,
          CITY: city,
          USER_ROLE: 'MEMBER',
          MEMBERSHIP_STATUS: status,
          JOIN_DATE: joinDate || nowIso.slice(0, 10),
          EXPIRY_DATE: expiryDate,
          ADMIN_NOTE: adminNote,
          LAST_LOGIN: '',
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };

        db.USERS.push(newUser);
        appendActivityLog(
          db,
          req.authUser!,
          'CREATE_MEMBER',
          `Menambahkan member baru ${newUser.FULL_NAME} (${newUser.MEMBER_ID}).`,
          newUser.ID,
        );
        await saveDatabase(db);
        return { duplicate: false as const, member: sanitizeUser(newUser) };
      });

      if (result.duplicate) {
        res.status(400).json({ error: 'ID Member sudah terdaftar. Gunakan ID unik lainnya.' });
        return;
      }
      res.status(201).json({ member: result.member });
    } catch (err) {
      console.error('Create member error:', err);
      res.status(500).json({ error: 'Gagal menambahkan member baru.' });
    }
  });

  app.put('/api/admin/members/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const fullName = String(req.body?.FULL_NAME || '').trim();
      const whatsapp = String(req.body?.WHATSAPP || '').trim();
      const address = String(req.body?.ADDRESS || '').trim();
      const city = String(req.body?.CITY || '').trim();
      const joinDate = String(req.body?.JOIN_DATE || '').trim();
      const expiryDate = String(req.body?.EXPIRY_DATE || '').trim();
      const status = String(req.body?.MEMBERSHIP_STATUS || 'ACTIVE').toUpperCase() as MembershipStatus;
      const adminNote = String(req.body?.ADMIN_NOTE || '').trim();

      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Nama lengkap member wajib diisi.' });
        return;
      }
      if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Status keanggotaan tidak valid.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (!member) return null;

        member.FULL_NAME = fullName;
        member.WHATSAPP = whatsapp;
        member.ADDRESS = address;
        member.CITY = city;
        if (joinDate) member.JOIN_DATE = joinDate;
        member.EXPIRY_DATE = expiryDate;
        member.MEMBERSHIP_STATUS = status;
        member.ADMIN_NOTE = adminNote;
        member.UPDATED_AT = new Date().toISOString();

        appendActivityLog(
          db,
          req.authUser!,
          'UPDATE_MEMBER',
          `Memperbarui data member ${member.FULL_NAME} (${member.MEMBER_ID}).`,
          member.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(member);
      });

      if (!result) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ member: result });
    } catch (err) {
      console.error('Update member error:', err);
      res.status(500).json({ error: 'Gagal memperbarui data member.' });
    }
  });

  app.patch('/api/admin/members/:id/status', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const status = String(req.body?.MEMBERSHIP_STATUS || '').toUpperCase() as MembershipStatus;
      if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Status keanggotaan tidak valid.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (!member) return null;
        member.MEMBERSHIP_STATUS = status;
        member.UPDATED_AT = new Date().toISOString();
        appendActivityLog(
          db,
          req.authUser!,
          'UPDATE_MEMBER_STATUS',
          `Mengubah status ${member.MEMBER_ID} menjadi ${status}.`,
          member.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(member);
      });

      if (!result) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ member: result });
    } catch (err) {
      console.error('Update status error:', err);
      res.status(500).json({ error: 'Gagal mengubah status member.' });
    }
  });

  app.post('/api/admin/members/:id/reset-password', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const newPassword = String(req.body?.newPassword || '');
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (!member) return null;
        const { hash, salt } = hashPassword(newPassword);
        member.PASSWORD_HASH = hash;
        member.PASSWORD_SALT = salt;
        member.UPDATED_AT = new Date().toISOString();
        appendActivityLog(
          db,
          req.authUser!,
          'RESET_PASSWORD',
          `Mereset password member ${member.FULL_NAME} (${member.MEMBER_ID}).`,
          member.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(member);
      });

      if (!result) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, member: result });
    } catch (err) {
      console.error('Reset password error:', err);
      res.status(500).json({ error: 'Gagal mereset password member.' });
    }
  });

  app.delete('/api/admin/members/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const deleted = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const idx = db.USERS.findIndex((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (idx === -1) return null;
        const [removed] = db.USERS.splice(idx, 1);
        appendActivityLog(
          db,
          req.authUser!,
          'DELETE_MEMBER',
          `Menghapus member ${removed.FULL_NAME} (${removed.MEMBER_ID}).`,
          removed.ID,
        );
        await saveDatabase(db);
        return removed.MEMBER_ID;
      });

      if (!deleted) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, deletedMemberId: deleted });
    } catch (err) {
      console.error('Delete member error:', err);
      res.status(500).json({ error: 'Gagal menghapus member.' });
    }
  });

  // Admin: URL Library CRUD
  app.get('/api/admin/urls', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const urls = filterAndSortUrls(db.URL_LIBRARY, { onlyActive: false, sortBy: 'order' });
      res.json({ urls });
    } catch (err) {
      console.error('Get URLs error:', err);
      res.status(500).json({ error: 'Gagal memuat URL Library.' });
    }
  });

  app.post('/api/admin/urls', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const title = String(req.body?.TITLE || '').trim();
      const categoryId = String(req.body?.CATEGORY_ID || '').trim();
      const shortDesc = String(req.body?.SHORT_DESCRIPTION || '').trim();
      const fullDesc = String(req.body?.FULL_DESCRIPTION || '').trim();
      const destUrl = String(req.body?.DESTINATION_URL || '').trim();
      const previewUrl = String(req.body?.PREVIEW_URL || '').trim();
      const coverImage = String(req.body?.COVER_IMAGE || '').trim();
      const icon = String(req.body?.ICON || 'Link').trim();
      const pubStatus = String(req.body?.PUBLICATION_STATUS || 'ACTIVE').toUpperCase() as PublicationStatus;
      const displayOrder = Number(req.body?.DISPLAY_ORDER) || 1;

      if (!title || !categoryId || !shortDesc) {
        res.status(400).json({ error: 'Judul, kategori, dan deskripsi singkat wajib diisi.' });
        return;
      }
      if (!isValidHttpUrl(destUrl)) {
        res.status(400).json({ error: 'URL Tujuan harus valid dan diawali http:// atau https://.' });
        return;
      }
      if (previewUrl && !isValidHttpUrl(previewUrl)) {
        res.status(400).json({ error: 'URL Preview harus diawali http:// atau https://.' });
        return;
      }
      if (coverImage && !isValidCoverAssetOrUrl(coverImage)) {
        res.status(400).json({ error: 'Gambar Cover harus URL http(s):// yang valid atau aset lokal.' });
        return;
      }
      if (!['ACTIVE', 'DRAFT', 'INACTIVE'].includes(pubStatus)) {
        res.status(400).json({ error: 'Status publikasi tidak valid.' });
        return;
      }

      const created = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();
        const urlId = generateSequentialCode(
          db.URL_LIBRARY.map((u) => u.URL_ID),
          'URL-',
          3,
        );
        const record: UrlLibraryRecord = {
          URL_ID: urlId,
          TITLE: title,
          CATEGORY_ID: categoryId,
          SHORT_DESCRIPTION: shortDesc,
          FULL_DESCRIPTION: fullDesc || shortDesc,
          DESTINATION_URL: destUrl,
          PREVIEW_URL: previewUrl,
          COVER_IMAGE: coverImage,
          ICON: icon,
          PUBLICATION_STATUS: pubStatus,
          DISPLAY_ORDER: displayOrder,
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };
        db.URL_LIBRARY.push(record);
        appendActivityLog(db, req.authUser!, 'CREATE_URL', `Menambahkan URL Library: ${record.TITLE}.`, record.URL_ID);
        await saveDatabase(db);
        return record;
      });

      res.status(201).json({ url: created });
    } catch (err) {
      console.error('Create URL error:', err);
      res.status(500).json({ error: 'Gagal menambahkan URL Library.' });
    }
  });

  app.put('/api/admin/urls/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const title = String(req.body?.TITLE || '').trim();
      const categoryId = String(req.body?.CATEGORY_ID || '').trim();
      const shortDesc = String(req.body?.SHORT_DESCRIPTION || '').trim();
      const fullDesc = String(req.body?.FULL_DESCRIPTION || '').trim();
      const destUrl = String(req.body?.DESTINATION_URL || '').trim();
      const previewUrl = String(req.body?.PREVIEW_URL || '').trim();
      const coverImage = String(req.body?.COVER_IMAGE || '').trim();
      const icon = String(req.body?.ICON || 'Link').trim();
      const pubStatus = String(req.body?.PUBLICATION_STATUS || 'ACTIVE').toUpperCase() as PublicationStatus;
      const displayOrder = Number(req.body?.DISPLAY_ORDER) || 1;

      if (!title || !categoryId || !shortDesc) {
        res.status(400).json({ error: 'Judul, kategori, dan deskripsi singkat wajib diisi.' });
        return;
      }
      if (!isValidHttpUrl(destUrl)) {
        res.status(400).json({ error: 'URL Tujuan harus valid dan diawali http:// atau https://.' });
        return;
      }
      if (previewUrl && !isValidHttpUrl(previewUrl)) {
        res.status(400).json({ error: 'URL Preview harus diawali http:// atau https://.' });
        return;
      }
      if (coverImage && !isValidCoverAssetOrUrl(coverImage)) {
        res.status(400).json({ error: 'Gambar Cover harus URL http(s):// yang valid atau aset lokal.' });
        return;
      }
      if (!['ACTIVE', 'DRAFT', 'INACTIVE'].includes(pubStatus)) {
        res.status(400).json({ error: 'Status publikasi tidak valid.' });
        return;
      }

      const updated = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const item = db.URL_LIBRARY.find((u) => u.URL_ID === targetId);
        if (!item) return null;
        item.TITLE = title;
        item.CATEGORY_ID = categoryId;
        item.SHORT_DESCRIPTION = shortDesc;
        item.FULL_DESCRIPTION = fullDesc || shortDesc;
        item.DESTINATION_URL = destUrl;
        item.PREVIEW_URL = previewUrl;
        item.COVER_IMAGE = coverImage;
        item.ICON = icon;
        item.PUBLICATION_STATUS = pubStatus;
        item.DISPLAY_ORDER = displayOrder;
        item.UPDATED_AT = new Date().toISOString();

        appendActivityLog(db, req.authUser!, 'UPDATE_URL', `Memperbarui URL Library: ${item.TITLE}.`, item.URL_ID);
        await saveDatabase(db);
        return item;
      });

      if (!updated) {
        res.status(404).json({ error: 'Item URL tidak ditemukan.' });
        return;
      }
      res.json({ url: updated });
    } catch (err) {
      console.error('Update URL error:', err);
      res.status(500).json({ error: 'Gagal memperbarui URL Library.' });
    }
  });

  app.delete('/api/admin/urls/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const removed = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const idx = db.URL_LIBRARY.findIndex((u) => u.URL_ID === targetId);
        if (idx === -1) return null;
        const [item] = db.URL_LIBRARY.splice(idx, 1);
        appendActivityLog(db, req.authUser!, 'DELETE_URL', `Menghapus URL Library: ${item.TITLE}.`, item.URL_ID);
        await saveDatabase(db);
        return item;
      });

      if (!removed) {
        res.status(404).json({ error: 'Item URL tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete URL error:', err);
      res.status(500).json({ error: 'Gagal menghapus URL Library.' });
    }
  });

  // Admin: Categories CRUD
  app.get('/api/admin/categories', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const categories = [...db.CATEGORIES].sort((a, b) => a.DISPLAY_ORDER - b.DISPLAY_ORDER);
      res.json({ categories });
    } catch (err) {
      console.error('Get categories error:', err);
      res.status(500).json({ error: 'Gagal memuat kategori.' });
    }
  });

  app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const name = String(req.body?.CATEGORY_NAME || '').trim();
      const desc = String(req.body?.CATEGORY_DESCRIPTION || '').trim();
      const icon = String(req.body?.ICON || 'Folder').trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const order = Number(req.body?.DISPLAY_ORDER) || 99;

      if (!name) {
        res.status(400).json({ error: 'Nama kategori wajib diisi.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        if (db.CATEGORIES.some((c) => c.CATEGORY_NAME.toLowerCase() === name.toLowerCase())) {
          return { duplicate: true as const };
        }
        const catId = generateSequentialCode(
          db.CATEGORIES.map((c) => c.CATEGORY_ID),
          'CAT-',
          3,
        );
        const record: CategoryRecord = {
          CATEGORY_ID: catId,
          CATEGORY_NAME: name,
          CATEGORY_DESCRIPTION: desc,
          ICON: icon,
          STATUS: status,
          DISPLAY_ORDER: order,
          CREATED_AT: new Date().toISOString(),
        };
        db.CATEGORIES.push(record);
        appendActivityLog(db, req.authUser!, 'CREATE_CATEGORY', `Menambahkan kategori: ${record.CATEGORY_NAME}.`, record.CATEGORY_ID);
        await saveDatabase(db);
        return { duplicate: false as const, category: record };
      });

      if (result.duplicate) {
        res.status(400).json({ error: 'Nama kategori sudah tersedia.' });
        return;
      }
      res.status(201).json({ category: result.category });
    } catch (err) {
      console.error('Create category error:', err);
      res.status(500).json({ error: 'Gagal menambahkan kategori.' });
    }
  });

  app.put('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const name = String(req.body?.CATEGORY_NAME || '').trim();
      const desc = String(req.body?.CATEGORY_DESCRIPTION || '').trim();
      const icon = String(req.body?.ICON || 'Folder').trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const order = Number(req.body?.DISPLAY_ORDER) || 1;

      if (!name) {
        res.status(400).json({ error: 'Nama kategori wajib diisi.' });
        return;
      }

      const updated = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const cat = db.CATEGORIES.find((c) => c.CATEGORY_ID === targetId);
        if (!cat) return null;
        cat.CATEGORY_NAME = name;
        cat.CATEGORY_DESCRIPTION = desc;
        cat.ICON = icon;
        cat.STATUS = status;
        cat.DISPLAY_ORDER = order;
        appendActivityLog(db, req.authUser!, 'UPDATE_CATEGORY', `Memperbarui kategori: ${cat.CATEGORY_NAME}.`, cat.CATEGORY_ID);
        await saveDatabase(db);
        return cat;
      });

      if (!updated) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }
      res.json({ category: updated });
    } catch (err) {
      console.error('Update category error:', err);
      res.status(500).json({ error: 'Gagal memperbarui kategori.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const inUse = db.URL_LIBRARY.some((u) => u.CATEGORY_ID === targetId);
        if (inUse) {
          return { inUse: true as const };
        }
        const idx = db.CATEGORIES.findIndex((c) => c.CATEGORY_ID === targetId);
        if (idx === -1) return { notFound: true as const };
        const [removed] = db.CATEGORIES.splice(idx, 1);
        appendActivityLog(db, req.authUser!, 'DELETE_CATEGORY', `Menghapus kategori: ${removed.CATEGORY_NAME}.`, removed.CATEGORY_ID);
        await saveDatabase(db);
        return { ok: true as const };
      });

      if ('inUse' in result) {
        res.status(400).json({ error: 'Kategori masih digunakan oleh item URL Library. Ubah kategori URL terkait terlebih dahulu.' });
        return;
      }
      if ('notFound' in result) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete category error:', err);
      res.status(500).json({ error: 'Gagal menghapus kategori.' });
    }
  });

  // Admin: Announcements CRUD
  app.get('/api/admin/announcements', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const announcements = [...db.ANNOUNCEMENTS].sort(
        (a, b) => new Date(b.PUBLICATION_DATE).getTime() - new Date(a.PUBLICATION_DATE).getTime(),
      );
      res.json({ announcements });
    } catch (err) {
      console.error('Get announcements error:', err);
      res.status(500).json({ error: 'Gagal memuat pengumuman.' });
    }
  });

  app.post('/api/admin/announcements', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const title = String(req.body?.TITLE || '').trim();
      const content = String(req.body?.CONTENT || '').trim();
      const pubDate = String(req.body?.PUBLICATION_DATE || new Date().toISOString().slice(0, 10)).trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (!title || !content) {
        res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
        return;
      }

      const created = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();
        const annId = generateSequentialCode(
          db.ANNOUNCEMENTS.map((a) => a.ANNOUNCEMENT_ID),
          'ANN-',
          3,
        );
        const record: AnnouncementRecord = {
          ANNOUNCEMENT_ID: annId,
          TITLE: title,
          CONTENT: content,
          PUBLICATION_DATE: pubDate || nowIso.slice(0, 10),
          STATUS: status,
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };
        db.ANNOUNCEMENTS.push(record);
        appendActivityLog(db, req.authUser!, 'CREATE_ANNOUNCEMENT', `Menerbitkan pengumuman: ${record.TITLE}.`, record.ANNOUNCEMENT_ID);
        await saveDatabase(db);
        return record;
      });

      res.status(201).json({ announcement: created });
    } catch (err) {
      console.error('Create announcement error:', err);
      res.status(500).json({ error: 'Gagal menambahkan pengumuman.' });
    }
  });

  app.put('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const title = String(req.body?.TITLE || '').trim();
      const content = String(req.body?.CONTENT || '').trim();
      const pubDate = String(req.body?.PUBLICATION_DATE || '').trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (!title || !content) {
        res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
        return;
      }

      const updated = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const item = db.ANNOUNCEMENTS.find((a) => a.ANNOUNCEMENT_ID === targetId);
        if (!item) return null;
        item.TITLE = title;
        item.CONTENT = content;
        if (pubDate) item.PUBLICATION_DATE = pubDate;
        item.STATUS = status;
        item.UPDATED_AT = new Date().toISOString();
        appendActivityLog(db, req.authUser!, 'UPDATE_ANNOUNCEMENT', `Memperbarui pengumuman: ${item.TITLE}.`, item.ANNOUNCEMENT_ID);
        await saveDatabase(db);
        return item;
      });

      if (!updated) {
        res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
        return;
      }
      res.json({ announcement: updated });
    } catch (err) {
      console.error('Update announcement error:', err);
      res.status(500).json({ error: 'Gagal memperbarui pengumuman.' });
    }
  });

  app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const removed = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const idx = db.ANNOUNCEMENTS.findIndex((a) => a.ANNOUNCEMENT_ID === targetId);
        if (idx === -1) return null;
        const [item] = db.ANNOUNCEMENTS.splice(idx, 1);
        appendActivityLog(db, req.authUser!, 'DELETE_ANNOUNCEMENT', `Menghapus pengumuman: ${item.TITLE}.`, item.ANNOUNCEMENT_ID);
        await saveDatabase(db);
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete announcement error:', err);
      res.status(500).json({ error: 'Gagal menghapus pengumuman.' });
    }
  });

  // Admin: Settings, Safe Migration, Google Apps Script Bridge Status & Bundle
  app.get('/api/admin/settings', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      res.json({
        settings: db.SETTINGS,
        logs: db.ACTIVITY_LOG.slice(0, 50),
        gasStatus: getGasConfigStatus(),
      });
    } catch (err) {
      console.error('Get settings error:', err);
      res.status(500).json({ error: 'Gagal memuat pengaturan.' });
    }
  });

  app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const updates = Array.isArray(req.body?.settings)
        ? (req.body.settings as Array<{ SETTING_KEY: string; SETTING_VALUE: string }>)
        : [];
      const updatedSettings = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();
        for (const item of updates) {
          const key = String(item?.SETTING_KEY || '').trim();
          const val = String(item?.SETTING_VALUE ?? '').trim();
          const existing = db.SETTINGS.find((s) => s.SETTING_KEY === key);
          if (existing) {
            existing.SETTING_VALUE = val;
            existing.UPDATED_AT = nowIso;
          }
        }
        appendActivityLog(db, req.authUser!, 'UPDATE_SETTINGS', 'Memperbarui pengaturan sistem portal.', 'SETTINGS');
        await saveDatabase(db);
        return db.SETTINGS;
      });
      res.json({ settings: updatedSettings });
    } catch (err) {
      console.error('Update settings error:', err);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan.' });
    }
  });

  app.post('/api/admin/safe-migrate', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const result = await withDbLock(async () => {
        const existing = await loadDatabase(true);
        const beforeMembers = existing.USERS.length;
        const migrated = safeMigrateDatabase(existing, new Date().toISOString());
        appendActivityLog(
          migrated.db,
          req.authUser!,
          'SAFE_MIGRATION',
          `Safe migration selesai. Member tetap: ${beforeMembers}, kategori ditambahkan: ${migrated.addedCategories}, pengaturan ditambahkan: ${migrated.addedSettings}.`,
          'DATABASE',
        );
        await saveDatabase(migrated.db);
        return {
          preservedUsers: beforeMembers,
          addedCategories: migrated.addedCategories,
          addedSettings: migrated.addedSettings,
        };
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Safe migration error:', err);
      res.status(500).json({ error: 'Gagal menjalankan pemeriksaan database.' });
    }
  });

  app.post('/api/admin/test-gas', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const status = getGasConfigStatus();
      if (!status.configured) {
        res.status(400).json({
          error: 'GAS_WEB_APP_URL atau GAS_API_SECRET belum dikonfigurasi pada environment server.',
        });
        return;
      }
      const pingResult = await pingGasServer();
      const db = await loadDatabase(true);
      await withDbLock(async () => {
        appendActivityLog(
          db,
          req.authUser!,
          'GAS_SYNC_TEST',
          'Menguji koneksi bridge Google Apps Script & Google Sheets berhasil.',
          pingResult.spreadsheetId || 'GAS',
        );
        await saveDatabase(db);
      });
      res.json({
        ok: true,
        spreadsheetId: pingResult.spreadsheetId || '',
        spreadsheetUrl: pingResult.spreadsheetUrl || '',
        timestamp: pingResult.timestamp || new Date().toISOString(),
      });
    } catch (err) {
      console.error('Test GAS connection error:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal terhubung ke server Google Apps Script.',
      });
    }
  });

  app.get('/api/admin/gas-bundle', requireAuth, requireAdmin, (_req, res) => {
    const gasDir = path.resolve(process.cwd(), 'gas');
    const files: Record<string, string> = {};
    for (const name of ['code.gs', 'setup.gs', 'index.html']) {
      const filePath = path.join(gasDir, name);
      files[name] = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
    }
    res.json({ files });
  });

  return app;
}
