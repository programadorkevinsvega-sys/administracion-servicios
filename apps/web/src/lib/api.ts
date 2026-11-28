import type {
  AccountBase,
  AccountDetail,
  AccountsResponse,
  AccountPayload,
  AuditResponse,
  CreateLimitPayload,
  Dashboard,
  ExportPayload,
  Limit,
  LimitListResponse,
  Platform,
  PlatformPayload,
  PlatformsResponse,
  Project,
  ProjectsResponse,
  ProjectPayload,
  User,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code?: string) {
    super(code ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set('Content-Type', 'application/json');

  const response = await fetch(`/api${path}`, { ...init, headers });

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const code = isRecord(data) && typeof data.error === 'string' ? data.error : undefined;
    throw new ApiError(response.status, code);
  }

  return data as T;
}

export const api = {
  me: () => request<{ user: User }>('/me'),
  dashboard: () => request<Dashboard>('/dashboard'),
  accounts: () => request<AccountsResponse>('/accounts'),
  account: (id: string) => request<AccountDetail>(`/accounts/${id}`),
  createAccount: (payload: AccountPayload) =>
    request<{ account: AccountBase }>('/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAccount: (id: string, payload: AccountPayload) =>
    request<{ account: AccountBase }>(`/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAccount: (id: string) =>
    request<void>(`/accounts/${id}`, { method: 'DELETE' }),
  revealPassword: (id: string) =>
    request<{ password: string }>(`/accounts/${id}/reveal`, { method: 'POST' }),
  platforms: () => request<PlatformsResponse>('/platforms'),
  createPlatform: (payload: PlatformPayload) =>
    request<{ platform: Platform }>('/platforms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePlatform: (id: string, payload: Partial<PlatformPayload>) =>
    request<{ platform: Platform }>(`/platforms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePlatform: (id: string) =>
    request<void>(`/platforms/${id}`, { method: 'DELETE' }),
  projects: () => request<ProjectsResponse>('/projects'),
  createProject: (payload: ProjectPayload) =>
    request<{ project: Project }>('/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProject: (id: string, payload: Partial<ProjectPayload>) =>
    request<{ project: Project }>(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteProject: (id: string) =>
    request<void>(`/projects/${id}`, { method: 'DELETE' }),
  createLimit: (payload: CreateLimitPayload) =>
    request<{ limit: Limit }>('/limits', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  endLimit: (id: string) =>
    request<{ limit: Limit }>(`/limits/${id}/end`, { method: 'POST' }),
  deleteLimit: (id: string) =>
    request<void>(`/limits/${id}`, { method: 'DELETE' }),
  audit: () => request<AuditResponse>('/audit?limit=200'),
  exportData: () => request<ExportPayload>('/export'),
  limitsFor: (accountId: string) =>
    request<LimitListResponse>(`/limits?accountId=${encodeURIComponent(accountId)}`),
};
