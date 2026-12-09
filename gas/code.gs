/**
 * GARDENIND MEMBER HUB — code.gs
 * Backend Google Apps Script + Database Google Sheets
 */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('GARDENIND MEMBER HUB — Garden Flower Indah')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function computePasswordHashGas_(password, salt) {
  var value = salt + ':' + password;
  for (var round = 0; round < 1000; round++) {
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
    value = Utilities.base64Encode(digest);
  }
  return value;
}

function constantTimeEqualsGas_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isValidHttpUrlGas_(url) {
  if (!url || typeof url !== 'string') return false;
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url.trim());
}

function readSheetAsObjects_(sheetName) {
  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  var headers = values[0];
  var list = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (!row[0] && !row[1]) continue;
    var obj = { _rowIndex: r + 1 };
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] instanceof Date ? row[c].toISOString().slice(0, 10) : row[c];
    }
    list.push(obj);
  }
  return list;
}

function sanitizeUserGas_(u) {
  var copy = {};
  for (var k in u) {
    if (k !== 'PASSWORD_HASH' && k !== 'PASSWORD_SALT' && k !== '_rowIndex') {
      copy[k] = u[k];
    }
  }
  return copy;
}

function createSessionGas_(user) {
  var token = Utilities.getUuid() + '-' + Utilities.getUuid();
  var settings = readSheetAsObjects_('SETTINGS');
  var expHours = 24;
  for (var i = 0; i < settings.length; i++) {
    if (settings[i].SETTING_KEY === 'SESSION_EXPIRY_HOURS') {
      expHours = Number(settings[i].SETTING_VALUE) || 24;
    }
  }
  var cache = CacheService.getScriptCache();
  var sessionObj = {
    uid: user.ID,
    memberId: user.MEMBER_ID,
    role: user.USER_ROLE,
    expiresAt: Date.now() + expHours * 3600 * 1000
  };
  cache.put('SESSION_' + token, JSON.stringify(sessionObj), Math.min(21600, expHours * 3600));
  return token;
}

function requireSessionGas_(token, requiredRole) {
  if (!token) throw new Error('Sesi tidak ditemukan. Silakan login kembali.');
  var cache = CacheService.getScriptCache();
  var raw = cache.get('SESSION_' + token);
  if (!raw) throw new Error('Sesi telah berakhir. Silakan login kembali.');
  var session = JSON.parse(raw);
  if (Date.now() > session.expiresAt) {
    cache.remove('SESSION_' + token);
    throw new Error('Sesi telah kedaluwarsa.');
  }
  if (requiredRole && session.role !== requiredRole) {
    throw new Error('Akses ditolak. Peran pengguna tidak diizinkan.');
  }
  var users = readSheetAsObjects_('USERS');
  for (var i = 0; i < users.length; i++) {
    if (users[i].ID === session.uid) {
      return users[i];
    }
  }
  throw new Error('Akun tidak ditemukan.');
}

function checkRateLimitGas_(key) {
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get('RL_' + key) || 0);
  if (count >= 5) {
    throw new Error('Terlalu banyak percobaan login gagal. Coba kembali dalam 15 menit.');
  }
}

function recordFailedLoginGas_(key) {
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get('RL_' + key) || 0) + 1;
  cache.put('RL_' + key, String(count), 900);
}

function appendLogGas_(actor, type, detail, targetId) {
  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName('ACTIVITY_LOG');
  var logId = 'LOG-' + Date.now();
  sheet.appendRow([logId, actor.ID, actor.MEMBER_ID, type, detail, targetId || '', new Date().toISOString()]);
}

function getAdminSetupStatus() {
  runSafeSetup();
  var users = readSheetAsObjects_('USERS');
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].USER_ROLE).toUpperCase() === 'ADMIN') {
      return { needsInitialSetup: false };
    }
  }
  return { needsInitialSetup: true };
}

function setupFirstAdminFromUi(adminId, fullName, password) {
  var res = configureInitialAdmin(adminId, fullName, password);
  return loginAdmin(res.adminId, password);
}

function loginAdmin(adminId, password) {
  var idNorm = String(adminId || '').trim().toUpperCase();
  if (!idNorm || !password) throw new Error('ID Admin dan Password wajib diisi.');
  checkRateLimitGas_('ADMIN_' + idNorm);

  var users = readSheetAsObjects_('USERS');
  var admin = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].USER_ROLE === 'ADMIN' && String(users[i].MEMBER_ID).toUpperCase() === idNorm) {
      admin = users[i];
      break;
    }
  }
  if (!admin || !constantTimeEqualsGas_(computePasswordHashGas_(password, admin.PASSWORD_SALT), admin.PASSWORD_HASH)) {
    recordFailedLoginGas_('ADMIN_' + idNorm);
    throw new Error('ID Admin atau Password salah.');
  }
  if (admin.MEMBERSHIP_STATUS !== 'ACTIVE') {
    throw new Error('Akun Admin tidak aktif.');
  }
  var token = createSessionGas_(admin);
  appendLogGas_(admin, 'LOGIN_ADMIN', 'Login Admin berhasil', admin.ID);
  return { token: token, user: sanitizeUserGas_(admin) };
}

function loginMember(memberId, password) {
  var idNorm = String(memberId || '').trim().toUpperCase();
  if (!idNorm || !password) throw new Error('ID Member dan Password wajib diisi.');
  checkRateLimitGas_('MEMBER_' + idNorm);

  var users = readSheetAsObjects_('USERS');
  var member = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].USER_ROLE === 'MEMBER' && String(users[i].MEMBER_ID).toUpperCase() === idNorm) {
      member = users[i];
      break;
    }
  }
  if (!member || !constantTimeEqualsGas_(computePasswordHashGas_(password, member.PASSWORD_SALT), member.PASSWORD_HASH)) {
    recordFailedLoginGas_('MEMBER_' + idNorm);
    throw new Error('ID Member atau Password tidak sesuai.');
  }
  if (member.MEMBERSHIP_STATUS !== 'ACTIVE') {
    throw new Error('Akun Anda berstatus ' + member.MEMBERSHIP_STATUS + '. Hubungi Admin Gardenind.');
  }
  var token = createSessionGas_(member);
  appendLogGas_(member, 'LOGIN_MEMBER', 'Login Member berhasil', member.ID);
  return { token: token, user: sanitizeUserGas_(member) };
}

function logoutSession(token) {
  if (token) {
    CacheService.getScriptCache().remove('SESSION_' + token);
  }
  return { ok: true };
}

function getAdminDashboardData(token) {
  requireSessionGas_(token, 'ADMIN');
  var users = readSheetAsObjects_('USERS');
  var urls = readSheetAsObjects_('URL_LIBRARY');
  var categories = readSheetAsObjects_('CATEGORIES');
  var announcements = readSheetAsObjects_('ANNOUNCEMENTS');
  var logs = readSheetAsObjects_('ACTIVITY_LOG');
  var settings = readSheetAsObjects_('SETTINGS');

  var members = [];
  for (var i = 0; i < users.length; i++) {
    if (users[i].USER_ROLE === 'MEMBER') members.push(sanitizeUserGas_(users[i]));
  }
  return {
    members: members,
    urls: urls,
    categories: categories,
    announcements: announcements,
    logs: logs.reverse().slice(0, 30),
    settings: settings
  };
}

function createMember(token, payload) {
  var admin = requireSessionGas_(token, 'ADMIN');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = getOrCreateSpreadsheet_();
    var sheet = ss.getSheetByName('USERS');
    var users = readSheetAsObjects_('USERS');
    var maxSeq = 0;
    for (var i = 0; i < users.length; i++) {
      var m = String(users[i].MEMBER_ID).match(/^GDI-2026-(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
    }
    var memberId = payload.MEMBER_ID ? String(payload.MEMBER_ID).trim().toUpperCase()
      : 'GDI-2026-' + ('0000' + (maxSeq + 1)).slice(-4);
    for (var j = 0; j < users.length; j++) {
      if (String(users[j].MEMBER_ID).toUpperCase() === memberId) {
        throw new Error('ID Member sudah digunakan.');
      }
    }
    if (!payload.PASSWORD || String(payload.PASSWORD).length < 6) {
      throw new Error('Password awal minimal 6 karakter.');
    }
    var salt = Utilities.getUuid().replace(/-/g, '');
    var hash = computePasswordHashGas_(String(payload.PASSWORD), salt);
    var nowIso = new Date().toISOString();
    var id = 'USR-' + Date.now();
    sheet.appendRow([
      id, memberId, String(payload.FULL_NAME || '').trim(),
      hash, salt, String(payload.WHATSAPP || ''), String(payload.ADDRESS || ''),
      String(payload.CITY || ''), 'MEMBER', String(payload.MEMBERSHIP_STATUS || 'ACTIVE'),
      String(payload.JOIN_DATE || nowIso.slice(0, 10)), String(payload.EXPIRY_DATE || ''),
      String(payload.ADMIN_NOTE || ''), '', nowIso, nowIso
    ]);
    appendLogGas_(admin, 'CREATE_MEMBER', 'Menambahkan member ' + memberId, id);
    return { ok: true, memberId: memberId };
  } finally {
    lock.releaseLock();
  }
}

function saveUrlItem(token, payload) {
  var admin = requireSessionGas_(token, 'ADMIN');
  if (!isValidHttpUrlGas_(payload.DESTINATION_URL)) {
    throw new Error('URL Tujuan harus diawali http:// atau https://');
  }
  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName('URL_LIBRARY');
  var nowIso = new Date().toISOString();
  var urlId = payload.URL_ID || 'URL-' + Date.now();
  if (payload.URL_ID) {
    var rows = readSheetAsObjects_('URL_LIBRARY');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].URL_ID === payload.URL_ID) {
        sheet.getRange(rows[i]._rowIndex, 2, 1, 11).setValues([[
          payload.TITLE, payload.CATEGORY_ID, payload.SHORT_DESCRIPTION, payload.FULL_DESCRIPTION,
          payload.DESTINATION_URL, payload.PREVIEW_URL || '', payload.COVER_IMAGE || '',
          payload.ICON || 'link', payload.PUBLICATION_STATUS || 'ACTIVE',
          Number(payload.DISPLAY_ORDER) || 1, rows[i].CREATED_AT
        ]]);
        sheet.getRange(rows[i]._rowIndex, 13).setValue(nowIso);
        appendLogGas_(admin, 'UPDATE_URL', 'Memperbarui URL ' + payload.TITLE, urlId);
        return { ok: true };
      }
    }
  }
  sheet.appendRow([
    urlId, payload.TITLE, payload.CATEGORY_ID, payload.SHORT_DESCRIPTION,
    payload.FULL_DESCRIPTION || payload.SHORT_DESCRIPTION, payload.DESTINATION_URL,
    payload.PREVIEW_URL || '', payload.COVER_IMAGE || '', payload.ICON || 'link',
    payload.PUBLICATION_STATUS || 'ACTIVE', Number(payload.DISPLAY_ORDER) || 1, nowIso, nowIso
  ]);
  appendLogGas_(admin, 'CREATE_URL', 'Menambahkan URL ' + payload.TITLE, urlId);
  return { ok: true };
}

function getMemberDashboardData(token) {
  var member = requireSessionGas_(token, 'MEMBER');
  var urls = readSheetAsObjects_('URL_LIBRARY');
  var categories = readSheetAsObjects_('CATEGORIES');
  var announcements = readSheetAsObjects_('ANNOUNCEMENTS');

  var activeUrls = urls.filter(function (u) { return u.PUBLICATION_STATUS === 'ACTIVE'; });
  var activeCats = categories.filter(function (c) { return c.STATUS === 'ACTIVE'; });
  var activeAnns = announcements.filter(function (a) { return a.STATUS === 'ACTIVE'; });

  return {
    member: sanitizeUserGas_(member),
    urls: activeUrls,
    categories: activeCats,
    announcements: activeAnns
  };
}

function changeMemberOwnPassword(token, currentPassword, newPassword) {
  var member = requireSessionGas_(token, 'MEMBER');
  if (!constantTimeEqualsGas_(computePasswordHashGas_(currentPassword, member.PASSWORD_SALT), member.PASSWORD_HASH)) {
    throw new Error('Password saat ini tidak sesuai.');
  }
  if (!newPassword || String(newPassword).length < 6) {
    throw new Error('Password baru minimal 6 karakter.');
  }
  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName('USERS');
  var salt = Utilities.getUuid().replace(/-/g, '');
  var hash = computePasswordHashGas_(String(newPassword), salt);
  sheet.getRange(member._rowIndex, 4, 1, 2).setValues([[hash, salt]]);
  sheet.getRange(member._rowIndex, 16).setValue(new Date().toISOString());
  appendLogGas_(member, 'CHANGE_PASSWORD', 'Member mengubah password sendiri', member.ID);
  return { ok: true };
}
