import { useState } from 'react';
import {
  Download,
  Info,
  Languages,
  ShieldCheck,
  Database,
} from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const { push } = useToast();
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cuentas-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      push(t('exported'), 'success');
    } catch {
      push(t('loadFailed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t('settingsTitle')}</h1>
        <p className="text-sm text-slate-400">{t('settingsSubtitle')}</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-indigo-300" />
            <h2 className="text-sm font-semibold">{t('languageTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">{t('languageDesc')}</p>
          <div className="mt-4 flex gap-2">
            {(['es', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={
                  lang === code
                    ? 'btn-primary flex-1'
                    : 'btn-ghost flex-1'
                }
              >
                {code === 'es' ? t('spanish') : t('english')}
              </button>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-300" />
            <h2 className="text-sm font-semibold">{t('dataTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">{t('dataDesc')}</p>
          <button
            type="button"
            className="btn-primary mt-4"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            <Download className="h-4 w-4" />
            {exporting ? t('loading') : t('exportData')}
          </button>
        </section>

        <section className="card p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-300" />
            <h2 className="text-sm font-semibold">{t('securityTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">{t('securityDesc')}</p>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-500">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Cloudflare Access (JWT)
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              AES-GCM + ENCRYPTION_KEY
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              audit_log
            </li>
          </ul>
        </section>

        <section className="card p-5">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-slate-300" />
            <h2 className="text-sm font-semibold">{t('aboutTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">{t('aboutDesc')}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="pill text-slate-300">Hono</span>
            <span className="pill text-slate-300">D1</span>
            <span className="pill text-slate-300">Pages</span>
            <span className="pill text-slate-300">React</span>
            <span className="pill text-slate-300">Tailwind</span>
          </div>
        </section>
      </div>
    </div>
  );
}
