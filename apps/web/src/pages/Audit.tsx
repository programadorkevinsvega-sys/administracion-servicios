import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { formatDateTime } from '../lib/time';
import type { AuditEntry } from '../lib/types';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';

function formatDetails(details: unknown): string {
  if (details === null || details === undefined) return '—';
  if (typeof details === 'string') return details;
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}

export function Audit() {
  const { t, lang } = useI18n();

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.audit();
      setEntries(data.entries);
    } catch {
      setError(t('loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return entries;

    return entries.filter((entry) =>
      [entry.actor, entry.action, entry.entity, entry.entityId ?? '']
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  }, [entries, search]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('auditTitle')}</h1>
          <p className="text-sm text-slate-400">{t('auditSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              className="input w-56 pl-9"
              placeholder={t('search')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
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
        {loading && entries.length === 0 ? (
          <LoadingState label={t('loading')} />
        ) : filtered.length === 0 ? (
          <EmptyState title={t('auditEmpty')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/40 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('colWhen')}</th>
                  <th className="px-4 py-3 font-medium">{t('colActor')}</th>
                  <th className="px-4 py-3 font-medium">{t('colAction')}</th>
                  <th className="px-4 py-3 font-medium">{t('colEntity')}</th>
                  <th className="px-4 py-3 font-medium">{t('colDetails')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => {
                  const details = formatDetails(entry.details);
                  return (
                    <tr key={entry.id} className="border-t border-slate-800/60">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                        {formatDateTime(entry.createdAt, lang)}
                      </td>
                      <td className="max-w-[14rem] truncate px-4 py-3 text-slate-300">
                        {entry.actor}
                      </td>
                      <td className="px-4 py-3">
                        <span className="pill text-indigo-200">
                          {entry.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {entry.entity}
                        {entry.entityId && (
                          <span className="ml-1 font-mono text-[11px] text-slate-600">
                            {entry.entityId}
                          </span>
                        )}
                      </td>
                      <td className="max-w-[22rem] px-4 py-3">
                        <code
                          className="block truncate font-mono text-[11px] text-slate-500"
                          title={details}
                        >
                          {details}
                        </code>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
