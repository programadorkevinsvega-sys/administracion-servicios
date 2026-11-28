import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../components/Modal';
import { api, ApiError } from '../lib/api';
import { useI18n, type TranslationKey } from '../lib/i18n';
import { useToast } from '../lib/toast';
import {
  PROJECT_STATUSES,
  type AccountSummary,
  type Platform,
  type Project,
  type ProjectLinkPayload,
  type ProjectPayload,
} from '../lib/types';

const statusKeys: Record<string, TranslationKey> = {
  active: 'projectStatusActive',
  paused: 'projectStatusPaused',
  done: 'projectStatusDone',
};

export function Projects() {
  const { t } = useI18n();
  const { push } = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('active');
  const [notes, setNotes] = useState('');
  const [links, setLinks] = useState<ProjectLinkPayload[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [projectData, accountData, platformData] = await Promise.all([
        api.projects(),
        api.accounts(),
        api.platforms(),
      ]);
      setProjects(projectData.projects);
      setAccounts(accountData.accounts);
      setPlatforms(platformData.platforms);
    } catch {
      setError(t('loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openNew = () => {
    setEditing(null);
    setName('');
    setStatus('active');
    setNotes('');
    setLinks([]);
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (project: Project) => {
    setEditing(project);
    setName(project.name);
    setStatus(project.status);
    setNotes(project.notes ?? '');
    setLinks(
      project.links.map((link) => ({
        accountId: link.accountId,
        platformId: link.platformId,
        notes: link.notes ?? '',
      })),
    );
    setFormError(null);
    setOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    if (!name.trim()) {
      setFormError(t('projectNameRequired'));
      return;
    }

    const payload: ProjectPayload = {
      name: name.trim(),
      status,
      notes: notes.trim() || null,
      links: links
        .filter((link) => link.accountId && link.platformId)
        .map((link) => ({
          accountId: link.accountId,
          platformId: link.platformId,
          notes: link.notes?.trim() || null,
        })),
    };

    setSaving(true);
    setFormError(null);

    try {
      if (editing) {
        await api.updateProject(editing.id, payload);
      } else {
        await api.createProject(payload);
      }
      push(editing ? t('projectUpdated') : t('projectCreated'), 'success');
      setOpen(false);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'invalid_link') {
        setFormError(t('invalidLink'));
      } else {
        setFormError(t('saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (project: Project) => {
    if (!window.confirm(t('deleteProjectBody'))) return;

    try {
      await api.deleteProject(project.id);
      push(t('projectDeleted'), 'success');
      await load();
    } catch {
      push(t('deleteFailed'), 'error');
    }
  };

  const accountEmail = (id: string) =>
    accounts.find((item) => item.id === id)?.email ?? id;
  const platformName = (id: string) =>
    platforms.find((item) => item.id === id)?.name ?? id;

  const addLink = () => {
    setLinks([
      ...links,
      {
        accountId: accounts[0]?.id ?? '',
        platformId: platforms[0]?.id ?? '',
        notes: null,
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t('projectsTitle')}</h1>
          <p className="mt-1 text-sm text-slate-400">{t('projectsSubtitle')}</p>
        </div>
        <button type="button" className="btn-primary" onClick={openNew}>
          <Plus className="h-4 w-4" />
          {t('newProject')}
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">{t('loading')}</p>
      ) : projects.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-10 text-center text-sm text-slate-400">
          {t('noProjects')}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <article
              key={project.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{project.name}</h2>
                  <span className="mt-1 inline-block rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                    {t(statusKeys[project.status] ?? 'projectStatusActive')}
                  </span>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    aria-label={t('editProject')}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(project)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    aria-label={t('deleteProject')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {project.links.length > 0 ? (
                <ul className="mt-3 space-y-1">
                  {project.links.map((link) => (
                    <li key={link.id} className="text-xs text-slate-300">
                      <span className="font-medium">
                        {platformName(link.platformId)}
                      </span>
                      <span className="text-slate-500"> · </span>
                      {accountEmail(link.accountId)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-slate-500">{t('noLinks')}</p>
              )}

              {project.notes && (
                <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/60 p-3 font-mono text-xs text-slate-300">
                  {project.notes}
                </pre>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t('editProject') : t('newProject')}
        subtitle={t('projectFormSubtitle')}
        wide
        footer={
          <>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setOpen(false)}
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              form="project-form"
              className="btn-primary"
              disabled={saving}
            >
              {saving ? t('loading') : t('save')}
            </button>
          </>
        }
      >
        <form id="project-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {formError}
            </p>
          )}

          <label className="space-y-1">
            <span className="label">{t('fieldProjectName')}</span>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('fieldProjectName')}
            />
          </label>

          <label className="space-y-1">
            <span className="label">{t('fieldProjectStatus')}</span>
            <select
              className="input"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              {PROJECT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(statusKeys[value])}
                </option>
              ))}
            </select>
          </label>

          <div>
            <div className="flex items-center justify-between">
              <span className="label">{t('projectLinks')}</span>
              <button type="button" className="btn-ghost" onClick={addLink}>
                <Plus className="h-3 w-3" />
                {t('addLink')}
              </button>
            </div>

            <div className="mt-2 space-y-2">
              {links.length === 0 && (
                <p className="text-xs text-slate-500">{t('noLinks')}</p>
              )}

              {links.map((link, index) => (
                <div
                  key={index}
                  className="grid gap-2 rounded-xl border border-slate-800 p-2 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <select
                    className="input"
                    value={link.platformId}
                    onChange={(event) =>
                      setLinks(
                        links.map((item, i) =>
                          i === index
                            ? { ...item, platformId: event.target.value }
                            : item,
                        ),
                      )
                    }
                  >
                    {platforms.map((platform) => (
                      <option key={platform.id} value={platform.id}>
                        {platform.name}
                      </option>
                    ))}
                  </select>

                  <select
                    className="input"
                    value={link.accountId}
                    onChange={(event) =>
                      setLinks(
                        links.map((item, i) =>
                          i === index
                            ? { ...item, accountId: event.target.value }
                            : item,
                        ),
                      )
                    }
                  >
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.email}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setLinks(links.filter((_, i) => i !== index))}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    aria-label={t('removeLink')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  <input
                    className="input sm:col-span-3"
                    value={link.notes ?? ''}
                    onChange={(event) =>
                      setLinks(
                        links.map((item, i) =>
                          i === index
                            ? { ...item, notes: event.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder={t('linkNotesPlaceholder')}
                  />
                </div>
              ))}
            </div>
          </div>

          <label className="space-y-1">
            <span className="label">{t('projectNotes')}</span>
            <textarea
              className="input min-h-[240px] font-mono text-xs"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t('projectNotesPlaceholder')}
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
