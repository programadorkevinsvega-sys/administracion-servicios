import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { useNow, formatDateTime } from '../lib/time';
import { copyText } from '../lib/clipboard';
import {
  accountStatusLabelKeys,
  providerLabelKeys,
  reasonLabelKeys,
} from '../lib/labels';
import type {
  AccountDetail as AccountDetailData,
  Limit,
  Platform,
} from '../lib/types';
import { AccountForm } from '../components/AccountForm';
import { ReportLimitModal } from '../components/ReportLimitModal';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { Countdown } from '../components/Countdown';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';

export function AccountDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { push } = useToast();
  const navigate = useNavigate();
  const now = useNow();

  const [detail, setDetail] = useState<AccountDetailData | null>(null);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [presetPlatformId, setPresetPlatformId] = useState<string | undefined>();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [revealed, setRevealed] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);
  const revealTimer = useRef<number | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [accountData, platformData] = await Promise.all([
        api.account(id),
        api.platforms(),
      ]);
      setDetail(accountData);
      setPlatforms(platformData.platforms);
    } catch {
      setError(t('loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(
    () => () => {
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
    },
    [],
  );

  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    push(ok ? t('copied') : t('networkError'), ok ? 'success' : 'error');
  };

  const handleReveal = async () => {
    if (!detail) return;

    if (revealed) {
      setRevealed(null);
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
      return;
    }

    setRevealing(true);
    try {
      const data = await api.revealPassword(detail.account.id);
      setRevealed(data.password);
      push(t('passwordRevealed'), 'success');
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
      revealTimer.current = window.setTimeout(() => setRevealed(null), 30000);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'no_password') {
        push(t('noPasswordError'), 'error');
      } else if (err instanceof ApiError && err.code === 'rate_limited') {
        push(t('rateLimited'), 'error');
      } else {
        push(t('networkError'), 'error');
      }
    } finally {
      setRevealing(false);
    }
  };

  const endLimit = async (limit: Limit) => {
    try {
      await api.endLimit(limit.id);
      push(t('limitEnded'), 'success');
      await load();
    } catch {
      push(t('saveFailed'), 'error');
    }
  };

  const removeLimit = async (limit: Limit) => {
    try {
      await api.deleteLimit(limit.id);
      push(t('deleted'), 'success');
      await load();
    } catch {
      push(t('deleteFailed'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    setDeleting(true);
    try {
      await api.deleteAccount(detail.account.id);
      push(t('accountDeleted'), 'success');
      navigate('/accounts');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'rate_limited') {
        push(t('rateLimited'), 'error');
      } else {
        push(t('deleteFailed'), 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !detail) {
    return <LoadingState label={t('loading')} />;
  }

  if (!detail) {
    return (
      <div className="space-y-4">
        <Link to="/accounts" className="btn-ghost w-fit">
          <ArrowLeft className="h-4 w-4" />
          {t('backToAccounts')}
        </Link>
        <ErrorBanner
          message={error ?? t('notFound')}
          onRetry={() => void load()}
          retryLabel={t('refresh')}
        />
      </div>
    );
  }

  const { account } = detail;
  const initialPlatformIds = detail.registrations.map(
    (registration) => registration.platformId,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/accounts" className="btn-ghost w-fit">
          <ArrowLeft className="h-4 w-4" />
          {t('backToAccounts')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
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
            className="btn-ghost"
            onClick={() => setFormOpen(true)}
          >
            <Pencil className="h-4 w-4" />
            {t('edit')}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setPresetPlatformId(undefined);
              setReportOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t('reportLimit')}
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            {t('delete')}
          </button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={() => void load()}
          retryLabel={t('refresh')}
        />
      )}

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold">{account.email}</h1>
              <StatusBadge state={account.status} />
              {account.hasPassword ? (
                <span className="pill text-emerald-300">{t('hasPassword')}</span>
              ) : (
                <span className="pill text-slate-400">{t('noPassword')}</span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-400">
              {account.label ?? t(providerLabelKeys[account.provider])} ·{' '}
              {t(accountStatusLabelKeys[account.status] ?? 'unknown')}
            </p>
            {account.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {account.tags.map((tag) => (
                  <span key={tag} className="pill text-slate-300">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void handleCopy(account.email)}
          >
            <Copy className="h-4 w-4" />
            {t('copyEmail')}
          </button>
        </div>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="label">{t('fieldProvider')}</dt>
            <dd>{t(providerLabelKeys[account.provider])}</dd>
          </div>
          <div>
            <dt className="label">{t('fieldRecoveryPhone')}</dt>
            <dd>{account.recoveryPhone ?? '—'}</dd>
          </div>
          <div>
            <dt className="label">{t('fieldRecoveryEmail')}</dt>
            <dd className="truncate">{account.recoveryEmail ?? '—'}</dd>
          </div>
          <div>
            <dt className="label">{t('generatedAt')}</dt>
            <dd>{formatDateTime(account.updatedAt, lang)}</dd>
          </div>
        </dl>

        {account.notes && (
          <div className="mt-4">
            <p className="label">{t('fieldNotes')}</p>
            <p className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm text-slate-300">
              {account.notes}
            </p>
          </div>
        )}
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            {t('fieldPassword')}
          </h2>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void handleReveal()}
            disabled={revealing || !account.hasPassword}
          >
            {revealed ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            {revealing ? t('loading') : revealed ? t('hide') : t('reveal')}
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2">
          <code className="flex-1 truncate font-mono text-sm text-slate-200">
            {revealed ?? '••••••••••••'}
          </code>
          {revealed && (
            <button
              type="button"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              onClick={() => void handleCopy(revealed)}
              title={t('copy')}
            >
              <Check className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          {t('registrations')}
        </h2>
        {detail.registrations.length === 0 ? (
          <div className="card">
            <EmptyState title={t('noPlatforms')} />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {detail.registrations.map((registration) => {
              const platform = registration.platform;
              const activeLimit = registration.activeLimit;
              return (
                <div key={registration.id} className="card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: platform?.color ?? '#64748b' }}
                      />
                      <p className="text-sm font-medium">
                        {platform?.name ?? t('unknown')}
                      </p>
                    </div>
                    <span className="pill text-slate-300">
                      {registration.plan ?? t('none')}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      {t('resetsAt')}
                    </span>
                    {activeLimit ? (
                      <Countdown target={activeLimit.resetsAt} now={now} />
                    ) : (
                      <span className="text-emerald-300">
                        {t('statusAvailable')}
                      </span>
                    )}
                  </div>

                  {activeLimit && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500">
                        {t(reasonLabelKeys[activeLimit.reason] ?? 'unknown')}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className="btn-ghost !px-2 !py-1 text-xs"
                          onClick={() => void endLimit(activeLimit)}
                        >
                          <Square className="h-3 w-3" />
                          {t('endEarly')}
                        </button>
                        <button
                          type="button"
                          className="btn-danger !px-2 !py-1 text-xs"
                          onClick={() => void removeLimit(activeLimit)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  {!activeLimit && (
                    <button
                      type="button"
                      className="btn-ghost mt-3 w-full !py-1 text-xs"
                      onClick={() => {
                        setPresetPlatformId(registration.platformId);
                        setReportOpen(true);
                      }}
                    >
                      <Play className="h-3 w-3" />
                      {t('reportLimit')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          {t('activeLimits')}
        </h2>
        {detail.activeLimits.length === 0 ? (
          <div className="card">
            <EmptyState title={t('noResults')} />
          </div>
        ) : (
          <div className="card divide-y divide-slate-800/60">
            {detail.activeLimits.map((limit) => {
              const platform = platforms.find((item) => item.id === limit.platformId);
              return (
                <div
                  key={limit.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {platform?.name ?? limit.platformId}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t(reasonLabelKeys[limit.reason] ?? 'unknown')} ·{' '}
                      {formatDateTime(limit.startedAt, lang)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Countdown target={limit.resetsAt} now={now} />
                    <button
                      type="button"
                      className="btn-ghost !px-2 !py-1 text-xs"
                      onClick={() => void endLimit(limit)}
                    >
                      {t('endEarly')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          {t('history')}
        </h2>
        {detail.history.length === 0 ? (
          <div className="card">
            <EmptyState title={t('noHistory')} />
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/40 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('fieldPlatform')}</th>
                  <th className="px-4 py-3 font-medium">{t('reason')}</th>
                  <th className="px-4 py-3 font-medium">{t('startedAt')}</th>
                  <th className="px-4 py-3 font-medium">{t('resetsAt')}</th>
                  <th className="px-4 py-3 font-medium">{t('endedAt')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {detail.history.map((limit) => {
                  const platform = platforms.find(
                    (item) => item.id === limit.platformId,
                  );
                  return (
                    <tr
                      key={limit.id}
                      className="border-t border-slate-800/60"
                    >
                      <td className="px-4 py-3">
                        {platform?.name ?? limit.platformId}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {t(reasonLabelKeys[limit.reason] ?? 'unknown')}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {formatDateTime(limit.startedAt, lang)}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {formatDateTime(limit.resetsAt, lang)}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {limit.endedAt
                          ? formatDateTime(limit.endedAt, lang)
                          : t('activeLimits')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                          onClick={() => void removeLimit(limit)}
                          title={t('delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <AccountForm
          onClose={() => setFormOpen(false)}
          platforms={platforms}
          account={account}
          initialPlatformIds={initialPlatformIds}
          onSaved={() => void load()}
        />
      )}

      {reportOpen && (
        <ReportLimitModal
          onClose={() => setReportOpen(false)}
          accounts={[
            {
              ...account,
              nextReleaseAt: null,
              platforms: detail.registrations.map((registration) => ({
                platformId: registration.platformId,
                key: registration.platform?.key ?? '',
                name: registration.platform?.name ?? registration.platformId,
                color: registration.platform?.color ?? '#64748b',
                registrationStatus: registration.status,
                plan: registration.plan,
                state: registration.state,
                resetsAt: registration.activeLimit?.resetsAt ?? null,
                reason: registration.activeLimit?.reason ?? null,
                limitId: registration.activeLimit?.id ?? null,
              })),
            },
          ]}
          platforms={platforms}
          presetAccountId={account.id}
          presetPlatformId={presetPlatformId}
          onCreated={() => void load()}
        />
      )}

      {deleteOpen && (
        <Modal
          open
          onClose={() => setDeleteOpen(false)}
          title={t('deleteAccountTitle')}
          footer={
            <>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setDeleteOpen(false)}
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => void handleDelete()}
                disabled={deleting}
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? t('loading') : t('delete')}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-300">{t('deleteAccountBody')}</p>
          <p className="mt-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm text-slate-200">
            {account.email}
          </p>
        </Modal>
      )}
    </div>
  );
}
