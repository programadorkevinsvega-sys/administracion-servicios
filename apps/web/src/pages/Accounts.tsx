import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { useNow } from '../lib/time';
import { providerLabelKeys } from '../lib/labels';
import type { AccountBase, AccountSummary, Platform } from '../lib/types';
import { AccountForm } from '../components/AccountForm';
import { Modal } from '../components/Modal';
import { PlatformChip } from '../components/PlatformChip';
import { Countdown } from '../components/Countdown';
import { StatusBadge } from '../components/StatusBadge';
import { ReportLimitModal } from '../components/ReportLimitModal';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';

export function Accounts() {
  const { t } = useI18n();
  const { push } = useToast();
  const navigate = useNavigate();
  const now = useNow();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AccountBase | null>(null);
  const [editingPlatformIds, setEditingPlatformIds] = useState<string[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<AccountSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [presetAccountId, setPresetAccountId] = useState<string | undefined>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.accounts();
      setAccounts(data.accounts);
      setPlatforms(data.platforms);
    } catch {
      setError(t('loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setEditingPlatformIds([]);
    setFormOpen(true);
  };

  const openEdit = (account: AccountSummary) => {
    setEditing(account);
    setEditingPlatformIds(account.platforms.map((item) => item.platformId));
    setFormOpen(true);
  };

  const openReport = (accountId?: string) => {
    setPresetAccountId(accountId);
    setReportOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteAccount(deleteTarget.id);
      push(t('accountDeleted'), 'success');
      setDeleteTarget(null);
      await load();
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

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return accounts.filter((account) => {
      if (providerFilter !== 'all' && account.provider !== providerFilter) {
        return false;
      }
      if (!query) return true;
      return [account.email, account.label ?? '', ...account.tags]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [accounts, search, providerFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('accountsTitle')}</h1>
          <p className="text-sm text-slate-400">{t('accountsSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </button>
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('newAccount')}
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
        </div>

        {loading && accounts.length === 0 ? (
          <LoadingState label={t('loading')} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={accounts.length === 0 ? t('noAccountsTitle') : t('noResults')}
            description={
              accounts.length === 0 ? t('noAccountsDesc') : undefined
            }
            action={
              accounts.length === 0 ? (
                <button type="button" className="btn-primary" onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  {t('newAccount')}
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/40 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('colAccount')}</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">
                    {t('fieldStatus')}
                  </th>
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
                        {account.label ?? t(providerLabelKeys[account.provider])}
                      </p>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <StatusBadge state={account.status} />
                    </td>
                    <td className="px-4 py-3">
                      {account.platforms.length === 0 ? (
                        <span className="text-xs text-slate-500">
                          {t('noPlatforms')}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {account.platforms.slice(0, 3).map((item) => (
                            <PlatformChip
                              key={item.platformId}
                              item={item}
                              now={now}
                            />
                          ))}
                          {account.platforms.length > 3 && (
                            <span className="pill text-slate-400">
                              +{account.platforms.length - 3}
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
                        <button
                          type="button"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
                          title={t('edit')}
                          onClick={(event) => {
                            event.stopPropagation();
                            openEdit(account);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                          title={t('delete')}
                          onClick={(event) => {
                            event.stopPropagation();
                            setDeleteTarget(account);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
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

      {formOpen && (
        <AccountForm
          onClose={() => setFormOpen(false)}
          platforms={platforms}
          account={editing}
          initialPlatformIds={editingPlatformIds}
          onSaved={() => void load()}
        />
      )}

      {reportOpen && (
        <ReportLimitModal
          onClose={() => setReportOpen(false)}
          accounts={accounts}
          platforms={platforms}
          presetAccountId={presetAccountId}
          onCreated={() => void load()}
        />
      )}

      {deleteTarget && (
        <Modal
          open
          onClose={() => setDeleteTarget(null)}
          title={t('deleteAccountTitle')}
          footer={
            <>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setDeleteTarget(null)}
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
            {deleteTarget.email}
          </p>
        </Modal>
      )}
    </div>
  );
}
