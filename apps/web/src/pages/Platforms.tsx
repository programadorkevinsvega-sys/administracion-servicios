import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Power, RefreshCw, Save, Trash2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { formatMinutes } from '../lib/time';
import { categoryLabelKeys } from '../lib/labels';
import {
  PLATFORM_CATEGORIES,
  type Platform,
  type PlatformPayload,
} from '../lib/types';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function PlatformForm({
  onClose,
  platform,
  onSaved,
}: {
  onClose: () => void;
  platform: Platform | null;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { push } = useToast();

  const [name, setName] = useState(platform?.name ?? '');
  const [key, setKey] = useState(platform?.key ?? '');
  const [category, setCategory] = useState(platform?.category ?? 'ai');
  const [color, setColor] = useState(platform?.color ?? '#6366f1');
  const [defaultCooldown, setDefaultCooldown] = useState(
    String(platform?.defaultCooldownMinutes ?? 300),
  );
  const [weeklyCooldown, setWeeklyCooldown] = useState(
    platform?.weeklyCooldownMinutes ? String(platform.weeklyCooldownMinutes) : '',
  );
  const [notes, setNotes] = useState(platform?.notes ?? '');
  const [active, setActive] = useState(platform?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const finalKey = key.trim() || slugify(name);
    if (!/^[a-z0-9_-]{1,40}$/.test(finalKey)) {
      setError(t('invalidKey'));
      return;
    }

    const defaultMinutes = Number(defaultCooldown);
    if (
      !Number.isFinite(defaultMinutes) ||
      defaultMinutes < 1 ||
      defaultMinutes > 43200
    ) {
      setError(t('invalidDuration'));
      return;
    }

    let weeklyMinutes: number | null = null;
    if (weeklyCooldown.trim()) {
      const parsed = Number(weeklyCooldown);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 43200) {
        setError(t('invalidDuration'));
        return;
      }
      weeklyMinutes = Math.trunc(parsed);
    }

    const payload: PlatformPayload = {
      name: name.trim(),
      category,
      color,
      defaultCooldownMinutes: Math.trunc(defaultMinutes),
      weeklyCooldownMinutes: weeklyMinutes,
      notes: notes.trim() || null,
    };

    if (!platform?.isSystem) payload.key = finalKey;

    setSaving(true);
    setError(null);

    try {
      if (platform) {
        if (platform.active !== active) payload.active = active;
        await api.updatePlatform(platform.id, payload);
      } else {
        payload.active = active;
        await api.createPlatform(payload);
      }
      push(platform ? t('platformUpdated') : t('platformCreated'), 'success');
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'platform_key_exists') {
        setError(t('platformKeyExists'));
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
      title={platform ? t('editPlatform') : t('newPlatform')}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button
            type="submit"
            form="platform-form"
            className="btn-primary"
            disabled={saving}
          >
            <Save className="h-4 w-4" />
            {saving ? t('loading') : t('save')}
          </button>
        </>
      }
    >
      <form id="platform-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="label">{t('fieldName')}</span>
            <input
              className="input"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldKey')}</span>
            <input
              className="input font-mono"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              disabled={platform?.isSystem}
              placeholder={slugify(name) || 'mi-plataforma'}
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldCategory')}</span>
            <select
              className="input"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {PLATFORM_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {t(categoryLabelKeys[value])}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldColor')}</span>
            <input
              type="color"
              className="h-10 w-full cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 px-1"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldDefaultCooldown')}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={43200}
              value={defaultCooldown}
              onChange={(event) => setDefaultCooldown(event.target.value)}
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldWeeklyCooldown')}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={43200}
              value={weeklyCooldown}
              onChange={(event) => setWeeklyCooldown(event.target.value)}
              placeholder={t('optional')}
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="label">{t('fieldNotes')}</span>
            <textarea
              className="input min-h-[72px]"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t('optional')}
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-400">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          {t('activePlatform')}
        </label>
      </form>
    </Modal>
  );
}

export function Platforms() {
  const { t } = useI18n();
  const { push } = useToast();

  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Platform | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Platform | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.platforms();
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
    setFormOpen(true);
  };

  const toggleActive = async (platform: Platform) => {
    setTogglingId(platform.id);
    try {
      await api.updatePlatform(platform.id, { active: !platform.active });
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'rate_limited') {
        push(t('rateLimited'), 'error');
      } else {
        push(t('saveFailed'), 'error');
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deletePlatform(deleteTarget.id);
      push(t('platformDeleted'), 'success');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'system_platform_protected') {
        push(t('systemProtected'), 'error');
      } else if (err instanceof ApiError && err.code === 'rate_limited') {
        push(t('rateLimited'), 'error');
      } else {
        push(t('deleteFailed'), 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  const grouped = PLATFORM_CATEGORIES.map((category) => ({
    category,
    items: platforms.filter((platform) => platform.category === category),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('platformsTitle')}</h1>
          <p className="text-sm text-slate-400">{t('platformsSubtitle')}</p>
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
            {t('newPlatform')}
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

      {loading && platforms.length === 0 ? (
        <LoadingState label={t('loading')} />
      ) : platforms.length === 0 ? (
        <div className="card">
          <EmptyState
            title={t('noResults')}
            action={
              <button type="button" className="btn-primary" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                {t('newPlatform')}
              </button>
            }
          />
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.category} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
              {t(categoryLabelKeys[group.category])}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map((platform) => (
                <div key={platform.id} className="card flex flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: platform.color }}
                      />
                      <div>
                        <p className="text-sm font-medium">{platform.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {platform.key}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="pill text-slate-300">
                        {platform.isSystem ? t('system') : t('custom')}
                      </span>
                      <span
                        className={`pill ${
                          platform.active
                            ? 'text-emerald-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {platform.active
                          ? t('activePlatform')
                          : t('inactivePlatform')}
                      </span>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-500">
                        {t('fieldDefaultCooldown')}
                      </dt>
                      <dd className="text-slate-200">
                        {formatMinutes(platform.defaultCooldownMinutes)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">
                        {t('fieldWeeklyCooldown')}
                      </dt>
                      <dd className="text-slate-200">
                        {formatMinutes(platform.weeklyCooldownMinutes)}
                      </dd>
                    </div>
                  </dl>

                  {platform.notes && (
                    <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                      {platform.notes}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {t('accountsCount', { count: platform.accountCount ?? 0 })}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
                        title={
                          platform.active
                            ? t('inactivePlatform')
                            : t('activePlatform')
                        }
                        onClick={() => void toggleActive(platform)}
                        disabled={togglingId === platform.id}
                      >
                        <Power
                          className={`h-4 w-4 ${
                            platform.active ? 'text-emerald-400' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
                        title={t('edit')}
                        onClick={() => {
                          setEditing(platform);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {!platform.isSystem && (
                        <button
                          type="button"
                          className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                          title={t('delete')}
                          onClick={() => setDeleteTarget(platform)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      {formOpen && (
        <PlatformForm
          onClose={() => setFormOpen(false)}
          platform={editing}
          onSaved={() => void load()}
        />
      )}

      {deleteTarget && (
        <Modal
          open
          onClose={() => setDeleteTarget(null)}
          title={t('deletePlatformTitle')}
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
          <p className="text-sm text-slate-300">{t('deletePlatformBody')}</p>
          <p className="mt-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm text-slate-200">
            {deleteTarget.name}
          </p>
        </Modal>
      )}
    </div>
  );
}
