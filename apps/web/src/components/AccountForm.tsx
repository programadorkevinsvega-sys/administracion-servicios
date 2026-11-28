import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { Modal } from './Modal';
import { api, ApiError } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { accountStatusLabelKeys, providerLabelKeys } from '../lib/labels';
import {
  ACCOUNT_STATUSES,
  PROVIDERS,
  type AccountBase,
  type AccountPayload,
  type Platform,
} from '../lib/types';

interface AccountFormProps {
  onClose: () => void;
  platforms: Platform[];
  account?: AccountBase | null;
  initialPlatformIds?: string[];
  onSaved: () => void;
}

export function AccountForm({
  onClose,
  platforms,
  account,
  initialPlatformIds = [],
  onSaved,
}: AccountFormProps) {
  const { t } = useI18n();
  const { push } = useToast();

  const [email, setEmail] = useState(account?.email ?? '');
  const [provider, setProvider] = useState(account?.provider ?? 'gmail');
  const [label, setLabel] = useState(account?.label ?? '');
  const [notes, setNotes] = useState(account?.notes ?? '');
  const [recoveryPhone, setRecoveryPhone] = useState(account?.recoveryPhone ?? '');
  const [recoveryEmail, setRecoveryEmail] = useState(account?.recoveryEmail ?? '');
  const [tags, setTags] = useState(account?.tags.join(', ') ?? '');
  const [status, setStatus] = useState(account?.status ?? 'active');
  const [password, setPassword] = useState('');
  const [clearPassword, setClearPassword] = useState(false);
  const [selectedPlatforms, setSelectedPlatforms] =
    useState<string[]>(initialPlatformIds);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!email.trim()) {
      setError(t('emailRequired'));
      return;
    }

    setSaving(true);
    setError(null);

    const payload: AccountPayload = {
      email: email.trim(),
      provider,
      label: label.trim() || null,
      notes: notes.trim() || null,
      recoveryPhone: recoveryPhone.trim() || null,
      recoveryEmail: recoveryEmail.trim() || null,
      tags: tags
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
      status,
      platforms: selectedPlatforms,
    };

    if (password.trim()) payload.password = password;
    if (account && clearPassword) payload.clearPassword = true;

    try {
      if (account) {
        await api.updateAccount(account.id, payload);
      } else {
        await api.createAccount(payload);
      }
      push(account ? t('accountUpdated') : t('accountCreated'), 'success');
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_already_exists') {
        setError(t('duplicateEmail'));
      } else if (err instanceof ApiError && err.code === 'rate_limited') {
        setError(t('rateLimited'));
      } else {
        setError(t('saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={account ? t('editAccount') : t('newAccount')}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button
            type="submit"
            form="account-form"
            className="btn-primary"
            disabled={saving}
          >
            <Save className="h-4 w-4" />
            {saving ? t('loading') : t('save')}
          </button>
        </>
      }
    >
      <form id="account-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="label">{t('fieldEmail')}</span>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoFocus
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldProvider')}</span>
            <select
              className="input"
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
            >
              {PROVIDERS.map((value) => (
                <option key={value} value={value}>
                  {t(providerLabelKeys[value])}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldLabel')}</span>
            <input
              className="input"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={t('optional')}
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldStatus')}</span>
            <select
              className="input"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              {ACCOUNT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(accountStatusLabelKeys[value])}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="label">{t('fieldTags')}</span>
            <input
              className="input"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="claude, trabajo, backup"
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldPassword')}</span>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                account?.hasPassword ? t('fieldPasswordKeep') : t('optional')
              }
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldRecoveryPhone')}</span>
            <input
              className="input"
              value={recoveryPhone}
              onChange={(event) => setRecoveryPhone(event.target.value)}
              placeholder={t('optional')}
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="label">{t('fieldRecoveryEmail')}</span>
            <input
              className="input"
              type="email"
              value={recoveryEmail}
              onChange={(event) => setRecoveryEmail(event.target.value)}
              placeholder={t('optional')}
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="label">{t('fieldNotes')}</span>
            <textarea
              className="input min-h-[88px]"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t('optional')}
            />
          </label>
        </div>

        {account?.hasPassword && (
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={clearPassword}
              onChange={(event) => setClearPassword(event.target.checked)}
            />
            {t('clearPassword')}
          </label>
        )}

        <div className="space-y-2">
          <span className="label">{t('fieldPlatforms')}</span>
          <div className="flex flex-wrap gap-2">
            {platforms
              .filter((platform) => platform.active)
              .map((platform) => {
                const selected = selectedPlatforms.includes(platform.id);
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => togglePlatform(platform.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                      selected
                        ? 'border-indigo-500/60 bg-indigo-500/10 text-indigo-100'
                        : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: platform.color }}
                    />
                    {platform.name}
                  </button>
                );
              })}
          </div>
        </div>
      </form>
    </Modal>
  );
}
