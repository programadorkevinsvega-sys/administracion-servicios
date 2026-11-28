import {
  listAccountRows,
  mapAccount,
  type AccountRow,
} from './accounts';
import { listPlatformRows, mapPlatform, type PlatformRow } from './platforms';
import {
  listAllRegistrations,
  type RegistrationRow,
} from './registrations';
import {
  listActiveLimits,
  listRecentLimits,
  type LimitRow,
} from './limits';

export type PlatformState = 'available' | 'cooling' | 'disabled';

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

export interface AccountSummary {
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

export function composeAccountSummaries(
  accountRows: AccountRow[],
  platformRows: PlatformRow[],
  registrations: RegistrationRow[],
  activeLimits: LimitRow[],
): AccountSummary[] {
  const platformById = new Map(platformRows.map((platform) => [platform.id, platform]));
  const activeByKey = new Map(
    activeLimits.map((limit) => [`${limit.account_id}:${limit.platform_id}`, limit]),
  );
  const registrationsByAccount = new Map<string, RegistrationRow[]>();

  for (const registration of registrations) {
    const list = registrationsByAccount.get(registration.account_id) ?? [];
    list.push(registration);
    registrationsByAccount.set(registration.account_id, list);
  }

  return accountRows.map((row) => {
    const platforms = (registrationsByAccount.get(row.id) ?? []).map((registration) => {
      const platform = platformById.get(registration.platform_id);
      const active = activeByKey.get(`${row.id}:${registration.platform_id}`);
      const state: PlatformState =
        row.status !== 'active' ? 'disabled' : active ? 'cooling' : 'available';

      return {
        platformId: registration.platform_id,
        key: platform?.key ?? '',
        name: platform?.name ?? '',
        color: platform?.color ?? '#64748b',
        registrationStatus: registration.status,
        plan: registration.plan,
        state,
        resetsAt: active?.resets_at ?? null,
        reason: active?.reason ?? null,
        limitId: active?.id ?? null,
      } satisfies AccountPlatformSummary;
    });

    const nextReleaseAt =
      platforms
        .map((platform) => platform.resetsAt)
        .filter((value): value is string => Boolean(value))
        .sort()[0] ?? null;

    return {
      ...mapAccount(row),
      nextReleaseAt,
      platforms,
    };
  });
}

function buildRecommendations(
  accountRows: AccountRow[],
  platformRows: PlatformRow[],
  registrations: RegistrationRow[],
  activeLimits: LimitRow[],
  recentLimits: LimitRow[],
): Recommendation[] {
  const lastUsed = new Map<string, string>();
  for (const limit of recentLimits) {
    const key = `${limit.account_id}:${limit.platform_id}`;
    if (!lastUsed.has(key)) lastUsed.set(key, limit.created_at);
  }

  const activeKeys = new Set(
    activeLimits.map((limit) => `${limit.account_id}:${limit.platform_id}`),
  );
  const accountById = new Map(accountRows.map((account) => [account.id, account]));
  const nextReleaseByPlatform = new Map<string, string>();

  for (const limit of activeLimits) {
    const current = nextReleaseByPlatform.get(limit.platform_id);
    if (!current || limit.resets_at < current) {
      nextReleaseByPlatform.set(limit.platform_id, limit.resets_at);
    }
  }

  return platformRows
    .filter((platform) => Boolean(platform.active))
    .map((platform) => {
      const candidates = registrations
        .filter(
          (registration) =>
            registration.platform_id === platform.id && registration.status !== 'expired',
        )
        .map((registration) => accountById.get(registration.account_id))
        .filter(
          (account): account is AccountRow =>
            account !== undefined && account.status === 'active',
        )
        .filter((account) => !activeKeys.has(`${account.id}:${platform.id}`))
        .sort((left, right) => {
          const leftUsed = lastUsed.get(`${left.id}:${platform.id}`) ?? '';
          const rightUsed = lastUsed.get(`${right.id}:${platform.id}`) ?? '';
          if (leftUsed !== rightUsed) return leftUsed < rightUsed ? -1 : 1;
          return left.email.localeCompare(right.email);
        });

      const best = candidates[0] ?? null;

      return {
        platformId: platform.id,
        key: platform.key,
        name: platform.name,
        color: platform.color,
        availableCount: candidates.length,
        best: best
          ? { accountId: best.id, email: best.email, label: best.label }
          : null,
        nextReleaseAt: nextReleaseByPlatform.get(platform.id) ?? null,
      } satisfies Recommendation;
    });
}

export async function buildDashboard(db: D1Database) {
  const [accountRows, platformRows, registrations, activeLimits, recentLimits] =
    await Promise.all([
      listAccountRows(db),
      listPlatformRows(db),
      listAllRegistrations(db),
      listActiveLimits(db),
      listRecentLimits(db, 1000),
    ]);

  const accounts = composeAccountSummaries(
    accountRows,
    platformRows,
    registrations,
    activeLimits,
  );

  const coolingAccountIds = new Set(activeLimits.map((limit) => limit.account_id));
  const activeAccounts = accountRows.filter((account) => account.status === 'active');

  const summary: DashboardSummary = {
    totalAccounts: accountRows.length,
    activeAccounts: activeAccounts.length,
    coolingAccounts: coolingAccountIds.size,
    availableAccounts: activeAccounts.filter((account) => !coolingAccountIds.has(account.id))
      .length,
    disabledAccounts: accountRows.length - activeAccounts.length,
    platforms: platformRows.filter((platform) => Boolean(platform.active)).length,
    registrations: registrations.length,
    activeLimits: activeLimits.length,
  };

  return {
    generatedAt: new Date().toISOString(),
    summary,
    platforms: platformRows.map(mapPlatform),
    accounts,
    recommendations: buildRecommendations(
      accountRows,
      platformRows,
      registrations,
      activeLimits,
      recentLimits,
    ),
  };
}
