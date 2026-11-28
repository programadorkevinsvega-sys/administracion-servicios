export type PlatformState = 'available' | 'cooling' | 'disabled';

export interface User {
  email: string;
  name?: string;
}

export interface Platform {
  id: string;
  key: string;
  name: string;
  category: string;
  color: string;
  defaultCooldownMinutes: number;
  weeklyCooldownMinutes: number | null;
  notes: string | null;
  isSystem: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  accountCount?: number;
}

export interface AccountBase {
  id: string;
  email: string;
  provider: string;
  label: string | null;
  notes: string | null;
  recoveryPhone: string | null;
  recoveryEmail: string | null;
  tags: string[];
  status: string;
  hasPassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AccountPlatformSummary {
  platformId: string;
  key: string;
  name: string;
  color: string;
  registrationStatus: string;
  plan: string | null;
  state: PlatformState;
  resetsAt: string | null;
  reason: string | null;
  limitId: string | null;
}

export interface AccountSummary extends AccountBase {
  nextReleaseAt: string | null;
  platforms: AccountPlatformSummary[];
}

export interface Recommendation {
  platformId: string;
  key: string;
  name: string;
  color: string;
  availableCount: number;
  best: { accountId: string; email: string; label: string | null } | null;
  nextReleaseAt: string | null;
}

export interface DashboardSummary {
  totalAccounts: number;
  activeAccounts: number;
  coolingAccounts: number;
  availableAccounts: number;
  disabledAccounts: number;
  platforms: number;
  registrations: number;
  activeLimits: number;
}

export interface Dashboard {
  generatedAt: string;
  summary: DashboardSummary;
  platforms: Platform[];
  accounts: AccountSummary[];
  recommendations: Recommendation[];
}

export interface Limit {
  id: string;
  accountId: string;
  platformId: string;
  reason: string;
  startedAt: string;
  resetsAt: string;
  endedAt: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface Registration {
  id: string;
  accountId: string;
  platformId: string;
  status: string;
  plan: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  platform: Platform | null;
  state: PlatformState;
  activeLimit: Limit | null;
}

export interface AccountDetail {
  account: AccountBase;
  registrations: Registration[];
  activeLimits: Limit[];
  history: Limit[];
}

export interface AccountsResponse {
  accounts: AccountSummary[];
  platforms: Platform[];
}

export interface PlatformsResponse {
  platforms: Platform[];
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: unknown;
  createdAt: string;
}

export interface AuditResponse {
  entries: AuditEntry[];
}

export interface LimitListResponse {
  limits: Limit[];
}

export interface ExportPayload {
  exportedAt: string;
  version: number;
  accounts: unknown[];
  platforms: unknown[];
  registrations: unknown[];
  limits: unknown[];
  projects: unknown[];
  projectLinks: unknown[];
}

export interface AccountPayload {
  email: string;
  provider: string;
  label: string | null;
  notes: string | null;
  recoveryPhone: string | null;
  recoveryEmail: string | null;
  tags: string[];
  status: string;
  platforms: string[];
  password?: string;
  clearPassword?: boolean;
}

export interface PlatformPayload {
  key?: string;
  name: string;
  category: string;
  color: string;
  defaultCooldownMinutes: number;
  weeklyCooldownMinutes: number | null;
  notes: string | null;
  active?: boolean;
}

export interface CreateLimitPayload {
  accountId: string;
  platformId: string;
  reason: string;
  durationMinutes?: number;
  resetsAt?: string;
  note?: string | null;
}

export interface ProjectLink {
  id: string;
  accountId: string;
  platformId: string;
  notes: string | null;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  status: string;
  notes: string | null;
  links: ProjectLink[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectsResponse {
  projects: Project[];
}

export interface ProjectLinkPayload {
  accountId: string;
  platformId: string;
  notes?: string | null;
}

export interface ProjectPayload {
  name: string;
  status: string;
  notes: string | null;
  links: ProjectLinkPayload[];
}

export const PROVIDERS = ['gmail', 'hotmail', 'outlook', 'yahoo', 'other'] as const;
export const ACCOUNT_STATUSES = ['active', 'disabled', 'burned'] as const;
export const LIMIT_REASONS = ['usage', 'weekly', 'custom', 'error'] as const;
export const PLATFORM_CATEGORIES = ['ai', 'ide', 'other'] as const;
export const PROJECT_STATUSES = ['active', 'paused', 'done'] as const;
