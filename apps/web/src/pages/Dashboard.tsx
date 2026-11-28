import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { useNow, formatDateTime, formatDuration, remainingMs } from '../lib/time';
import { copyText } from '../lib/clipboard';
import { providerLabelKeys } from '../lib/labels';
import type { Dashboard } from '../lib/types';
import { PlatformChip } from '../components/PlatformChip';
import { Countdown } from '../components/Countdown';
import { ReportLimitModal } from '../components/ReportLimitModal';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';

export function Dashboard() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const navigate = useNavigate();
  const now = useNow();

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reportOpen, setReportOpen] = useState(false);
  const [presetAccountId, setPresetAccountId] = useState<string | undefined>();
  const [presetPlatformId, setPresetPlatformId] = useState<string | undefined>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDashboard(await api.dashboard());
    } catch {
      setError(t('loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openReport = (accountId?: string, platformId?: string) => {
    setPresetAccountId(accountId);
    setPresetPlatformId(platformId);
    setReportOpen(true);
  };

  const handleCopy = async (email: string) => {
    const ok = await copyText(email);
    push(ok ? t('copied') : t('networkError'), ok ? 'success' : 'error');
  };

  const filtered = useMemo(() => {
    if (!dashboard) return [];
    const query = search.trim().toLowerCase();

    return dashboard.accounts.filter((account) => {
      if (query) {
        const haystack = [
          account.email,
          account.label ?? '',
          ...account.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (providerFilter !== 'all' && account.provider !== providerFilter) {
        return false;
      }

      if (
        platformFilter !== 'all' &&
        !account.platforms.some((item) => item.platformId === platformFilter)
      ) {
        return false;
      }

      if (statusFilter !== 'all') {
        const isDisabled = account.status !== 'active';
        if (statusFilter === 'disabled' && !isDisabled) return false;
        if (statusFilter === 'cooling' && (isDisabled || !account.nextReleaseAt)) {
          return false;
        }
        if (statusFilter === 'available' && (isDisabled || account.nextReleaseAt)) {
          return false;
        }
      }

      return true;
    });
  }, [dashboard, search, platformFilter, providerFilter, statusFilter]);

  if (loading && !dashboard) {
    return <LoadingState label={t('loading')} />;
  }

  if (!dashboard) {
    return (
      <div className="space-y-4">
        <ErrorBanner
          message={error ?? t('loadFailed')}
          onRetry={() => void load()}
          retryLabel={t('refresh')}
        />
      </div>
    );
  }

  const stats = [
    {
      label: t('statTotal'),
      value: dashboard.summary.totalAccounts,
      icon: Users,
      tone: 'text-indigo-300',
    },
    {
      label: t('statAvailable'),
      value: dashboard.summary.availableAccounts,
      icon: CheckCircle2,
      tone: 'text-emerald-300',
    },
    {
      label: t('statCooling'),
      value: dashboard.summary.coolingAccounts,
      icon: Clock,
      tone: 'text-amber-300',
    },
    {
      label: t('statPlatforms'),
      value: dashboard.summary.platforms,
      icon: Layers,
      tone: 'text-sky-300',
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('dashboardTitle')}</h1>
          <p className="text-sm text-slate-400">{t('dashboardSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">
            {t('generatedAt')} {formatDateTime(dashboard.generatedAt, lang)}
          </span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => openReport()}
          >
            <Plus className="h-4 w-4" />
            {t('reportLimit')}
          </button>
        </div>
      </header>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={() => void load()}
          retryLabel={t('refresh')}
        />
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {stat.label}
              </p>
              <stat.icon className={`h-4 w-4 ${stat.tone}`} />
            </div>
            <p className="mt-2 text-3xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          {t('bestNow')}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {dashboard.recommendations.map((rec) => {
            const best = rec.best;
            return (
              <div key={rec.platformId} className="card flex flex-col p-4">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: rec.color }}
                  />
                  <p className="text-sm font-medium">{rec.name}</p>
                </div>

                {best ? (
                  <div className="mt-3 flex flex-1 flex-col gap-2">
                    <p className="truncate text-sm text-slate-200">{best.email}</p>
                    <p className="text-xs text-emerald-300">
                      {t('availableCount', { count: rec.availableCount })}
                    </p>
                    <div className="mt-auto flex gap-2 pt-1">
                      <button
                        type="button"
                        className="btn-ghost flex-1 !px-2 !py-1 text-xs"
                        onClick={() => void handleCopy(best.email)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {t('copy')}
                      </button>
                      <button
                        type="button"
                        className="btn-primary flex-1 !px-2 !py-1 text-xs"
                        onClick={() => openReport(best.accountId, rec.platformId)}
                      >
                        {t('reportLimit')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-1 flex-col gap-1">
                    <p className="text-xs text-slate-400">{t('noAvailable')}</p>
                    {rec.nextReleaseAt && (
                      <p className="text-xs text-amber-300">
                        {t('coolingFor', {
                          time: formatDuration(remainingMs(rec.nextReleaseAt, now)),
                        })}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-800/80 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              className="input pl-9"
              placeholder={t('searchAccountsPlaceholder')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <select
            className="input sm:w-52"
            value={platformFilter}
            onChange={(event) => setPlatformFilter(event.target.value)}
          >
            <option value="all">{t('allPlatforms')}</option>
            {dashboard.platforms
              .filter((platform) => platform.active)
              .map((platform) => (
                <option key={platform.id} value={platform.id}>
                  {platform.name}
                </option>
              ))}
          </select>
          <select
            className="input sm:w-44"
            value={providerFilter}
            onChange={(event) => setProviderFilter(event.target.value)}
          >
            <option value="all">{t('allProviders')}</option>
            {Object.entries(providerLabelKeys).map(([value, key]) => (
              <option key={value} value={value}>
                {t(key)}
              </option>
            ))}
          </select>
          <select
            className="input sm:w-44"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">{t('allStatuses')}</option>
            <option value="available">{t('statusAvailable')}</option>
            <option value="cooling">{t('statusCooling')}</option>
            <option value="disabled">{t('statusDisabled')}</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={dashboard.accounts.length === 0 ? t('noAccountsTitle') : t('noResults')}
            description={
              dashboard.accounts.length === 0 ? t('noAccountsDesc') : undefined
            }
            action={
              dashboard.accounts.length === 0 ? (
                <Link to="/accounts" className="btn-primary">
                  <Plus className="h-4 w-4" />
                  {t('newAccount')}
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/40 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('colAccount')}</th>
                  <th className="px-4 py-3 font-medium">{t('colPlatforms')}</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">
                    {t('colNextRelease')}
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    {t('colActions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((account) => (
                  <tr
                    key={account.id}
                    onClick={() => navigate(`/accounts/${account.id}`)}
                    className="cursor-pointer border-t border-slate-800/60 transition hover:bg-slate-800/30"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-100">{account.email}</p>
                      <p className="text-xs text-slate-500">
                        {account.label ?? account.provider}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {account.platforms.length === 0 ? (
                        <span className="text-xs text-slate-500">
                          {t('noPlatforms')}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {account.platforms.slice(0, 4).map((item) => (
                            <PlatformChip
                              key={item.platformId}
                              item={item}
                              now={now}
                            />
                          ))}
                          {account.platforms.length > 4 && (
                            <span className="pill text-slate-400">
                              +{account.platforms.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 lg:table-cell">
                      <Countdown target={account.nextReleaseAt} now={now} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="btn-ghost !px-2 !py-1 text-xs"
                          onClick={(event) => {
                            event.stopPropagation();
                            openReport(account.id);
                          }}
                        >
                          {t('reportLimit')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {reportOpen && (
        <ReportLimitModal
          onClose={() => setReportOpen(false)}
          accounts={dashboard.accounts}
          platforms={dashboard.platforms}
          presetAccountId={presetAccountId}
          presetPlatformId={presetPlatformId}
          onCreated={() => void load()}
        />
      )}
    </div>
  );
}
