import { useState, type FormEvent } from 'react';
import { Play } from 'lucide-react';
import { Modal } from './Modal';
import { api, ApiError } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { reasonLabelKeys } from '../lib/labels';
import {
  LIMIT_REASONS,
  type AccountSummary,
  type CreateLimitPayload,
  type Platform,
} from '../lib/types';

interface ReportLimitModalProps {
  onClose: () => void;
  accounts: AccountSummary[];
  platforms: Platform[];
  presetAccountId?: string;
  presetPlatformId?: string;
  onCreated: () => void;
}

export function ReportLimitModal({
  onClose,
  accounts,
  platforms,
  presetAccountId,
  presetPlatformId,
  onCreated,
}: ReportLimitModalProps) {
  const { t } = useI18n();
  const { push } = useToast();

  const initialAccountId = presetAccountId ?? accounts[0]?.id ?? '';
  const [accountId, setAccountId] = useState(initialAccountId);
  const [platformId, setPlatformId] = useState(() => {
    if (presetPlatformId) return presetPlatformId;
    const account = accounts.find((item) => item.id === initialAccountId);
    const firstRegistered = account?.platforms[0];
    return firstRegistered?.platformId ?? platforms.find((p) => p.active)?.id ?? '';
  });
  const [reason, setReason] = useState('usage');
  const [duration, setDuration] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedPlatform = platforms.find((item) => item.id === platformId);

  const presetMinutes =
    reason === 'weekly'
      ? (selectedPlatform?.weeklyCooldownMinutes ??
        selectedPlatform?.defaultCooldownMinutes ??
        300)
      : (selectedPlatform?.defaultCooldownMinutes ?? 300);

  const handleAccountChange = (nextId: string) => {
    setAccountId(nextId);
    const account = accounts.find((item) => item.id === nextId);
    const stillValid = account?.platforms.some(
      (item) => item.platformId === platformId,
    );
    if (account && !stillValid && account.platforms[0]) {
      setPlatformId(account.platforms[0].platformId);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!accountId || !platformId) return;

    const payload: CreateLimitPayload = {
      accountId,
      platformId,
      reason,
      note: note.trim() || null,
    };

    if (reason === 'custom') {
      const minutes = Number(duration);
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 43200) {
        setError(t('invalidDuration'));
        return;
      }
      payload.durationMinutes = Math.trunc(minutes);
    }

    setSaving(true);
    setError(null);

    try {
      await api.createLimit(payload);
      push(t('limitStarted'), 'success');
      onCreated();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'rate_limited') {
        setError(t('rateLimited'));
      } else {
        setError(t('saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  const hasAccounts = accounts.length > 0;

  return (
    <Modal
      open
      onClose={onClose}
      title={t('reportLimitTitle')}
      subtitle={t('reportLimitSubtitle')}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button
            type="submit"
            form="limit-form"
            className="btn-primary"
            disabled={saving || !hasAccounts}
          >
            <Play className="h-4 w-4" />
            {saving ? t('loading') : t('startLimit')}
          </button>
        </>
      }
    >
      {!hasAccounts ? (
        <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-6 text-center text-sm text-slate-400">
          {t('noAccountsTitle')}
        </p>
      ) : (
        <form id="limit-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <label className="space-y-1">
            <span className="label">{t('fieldAccount')}</span>
            <select
              className="input"
              value={accountId}
              onChange={(event) => handleAccountChange(event.target.value)}
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.email}
                  {account.label ? ` — ${account.label}` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldPlatform')}</span>
            <select
              className="input"
              value={platformId}
              onChange={(event) => setPlatformId(event.target.value)}
            >
              {platforms
                .filter((platform) => platform.active)
                .map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name}
                  </option>
                ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldReason')}</span>
            <select
              className="input"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              {LIMIT_REASONS.map((value) => (
                <option key={value} value={value}>
                  {t(reasonLabelKeys[value])}
                </option>
              ))}
            </select>
          </label>

          {reason === 'custom' ? (
            <label className="space-y-1">
              <span className="label">{t('fieldDuration')}</span>
              <input
                className="input"
                type="number"
                min={1}
                max={43200}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                placeholder={String(presetMinutes)}
              />
            </label>
          ) : (
            <p className="text-xs text-slate-500">
              {t('durationHint', {
                platform: selectedPlatform?.name ?? '',
                minutes: presetMinutes,
              })}
            </p>
          )}

          <label className="space-y-1">
            <span className="label">{t('fieldNote')}</span>
            <textarea
              className="input min-h-[72px]"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('notePlaceholder')}
            />
          </label>
        </form>
      )}
    </Modal>
  );
}
