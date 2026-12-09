import type {
  ActivityLogRecord,
  AnnouncementRecord,
  AuthSession,
  CategoryRecord,
  DashboardStats,
  PublicUser,
  SettingRecord,
  UrlLibraryRecord,
} from '../types/gardenind';

let activeToken: string | null = null;

export function setAuthToken(token: string | null): void {
  activeToken = token;
}

export function getAuthToken(): string | null {
  return activeToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const response = await fetch(url, { ...options, headers });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const msg = typeof data.error === 'string' ? data.error : `Terjadi kesalahan (${response.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  getPublicInfo: () =>
    apiFetch<{ businessName: string; tagline: string; ownerNames: string; whatsappContact: string }>('/api/public/info'),

  getAdminStatus: () =>
    apiFetch<{ configuredViaEnv: boolean; needsInitialSetup: boolean }>('/api/auth/admin/status'),

  setupInitialAdmin: (payload: { adminId: string; fullName: string; password: string }) =>
    apiFetch<AuthSession>('/api/auth/admin/setup', { method: 'POST', body: JSON.stringify(payload) }),

  loginAdmin: (payload: { adminId: string; password: string }) =>
    apiFetch<AuthSession>('/api/auth/admin/login', { method: 'POST', body: JSON.stringify(payload) }),

  loginMember: (payload: { memberId: string; password: string }) =>
    apiFetch<AuthSession>('/api/auth/member/login', { method: 'POST', body: JSON.stringify(payload) }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Member endpoints
  getMemberDashboard: () =>
    apiFetch<{
      member: PublicUser;
      summary: { totalActiveUrls: number; totalActiveCategories: number; totalAnnouncements: number };
      categories: CategoryRecord[];
      urls: UrlLibraryRecord[];
      announcements: AnnouncementRecord[];
    }>('/api/member/dashboard'),

  changeMemberPassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiFetch<{ ok: boolean; message: string }>('/api/member/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin endpoints
  getAdminOverview: () =>
    apiFetch<{ stats: DashboardStats; recentLogs: ActivityLogRecord[] }>('/api/admin/overview'),

  getMembers: () => apiFetch<{ members: PublicUser[] }>('/api/admin/members'),
  getNextMemberId: () => apiFetch<{ nextId: string }>('/api/admin/members/next-id'),
  createMember: (payload: Record<string, unknown>) =>
    apiFetch<{ member: PublicUser }>('/api/admin/members', { method: 'POST', body: JSON.stringify(payload) }),
  updateMember: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ member: PublicUser }>(`/api/admin/members/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateMemberStatus: (id: string, status: string) =>
    apiFetch<{ member: PublicUser }>(`/api/admin/members/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ MEMBERSHIP_STATUS: status }),
    }),
  resetMemberPassword: (id: string, newPassword: string) =>
    apiFetch<{ ok: boolean; member: PublicUser }>(`/api/admin/members/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),
  deleteMember: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/members/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getUrls: () => apiFetch<{ urls: UrlLibraryRecord[] }>('/api/admin/urls'),
  createUrl: (payload: Record<string, unknown>) =>
    apiFetch<{ url: UrlLibraryRecord }>('/api/admin/urls', { method: 'POST', body: JSON.stringify(payload) }),
  updateUrl: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ url: UrlLibraryRecord }>(`/api/admin/urls/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteUrl: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/urls/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getCategories: () => apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories'),
  createCategory: (payload: Record<string, unknown>) =>
    apiFetch<{ category: CategoryRecord }>('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ category: CategoryRecord }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getAnnouncements: () => apiFetch<{ announcements: AnnouncementRecord[] }>('/api/admin/announcements'),
  createAnnouncement: (payload: Record<string, unknown>) =>
    apiFetch<{ announcement: AnnouncementRecord }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAnnouncement: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ announcement: AnnouncementRecord }>(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteAnnouncement: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getSettings: () =>
    apiFetch<{
      settings: SettingRecord[];
      logs: ActivityLogRecord[];
      gasStatus?: {
        configured: boolean;
        validUrl: boolean;
        hasSecret: boolean;
        maskedUrl: string;
      };
    }>('/api/admin/settings'),
  updateSettings: (settings: Array<{ SETTING_KEY: string; SETTING_VALUE: string }>) =>
    apiFetch<{ settings: SettingRecord[] }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    }),
  runSafeMigration: () =>
    apiFetch<{ ok: boolean; preservedUsers: number; addedCategories: number; addedSettings: number }>(
      '/api/admin/safe-migrate',
      { method: 'POST' },
    ),
  testGasConnection: () =>
    apiFetch<{
      ok: boolean;
      spreadsheetId: string;
      spreadsheetUrl: string;
      timestamp: string;
    }>('/api/admin/test-gas', { method: 'POST' }),
  getGasBundle: () => apiFetch<{ files: Record<string, string> }>('/api/admin/gas-bundle'),
};
