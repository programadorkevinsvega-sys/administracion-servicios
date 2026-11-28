import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  FolderKanban,
  Languages,
  Layers,
  LayoutDashboard,
  Mail,
  Menu,
  ScrollText,
  Settings as SettingsIcon,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../lib/api';
import { useI18n, type TranslationKey } from '../lib/i18n';
import type { User } from '../lib/types';

interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { to: '/', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/accounts', labelKey: 'navAccounts', icon: Users },
  { to: '/platforms', labelKey: 'navPlatforms', icon: Layers },
  { to: '/projects', labelKey: 'navProjects', icon: FolderKanban },
  { to: '/audit', labelKey: 'navAudit', icon: ScrollText },
  { to: '/settings', labelKey: 'navSettings', icon: SettingsIcon },
];

function LanguageToggle() {
  const { lang, setLang, t } = useI18n();

  return (
    <div className="flex items-center gap-1 rounded-xl border border-slate-800 p-0.5">
      <Languages className="ml-1.5 h-3.5 w-3.5 text-slate-500" />
      {(['es', 'en'] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          title={code === 'es' ? t('spanish') : t('english')}
          className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
            lang === code
              ? 'bg-indigo-500 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();

  return (
    <>
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold">{t('appName')}</p>
          <p className="text-[11px] text-slate-500">Worker + D1 + Pages</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-500/15 text-indigo-200'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`
            }
          >
            <item.icon className="h-4 w-4" />
            {t(item.labelKey)}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

export function Layout() {
  const { t } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-800/80 bg-slate-950/80 backdrop-blur md:flex">
        <SidebarContent />
        <div className="truncate border-t border-slate-800/80 px-5 py-4 text-xs text-slate-500">
          {user?.email ?? ''}
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800/80 bg-slate-950 transition-transform md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="absolute right-3 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-800"
          aria-label={t('close')}
        >
          <X className="h-4 w-4" />
        </button>
        <SidebarContent onNavigate={() => setMobileOpen(false)} />
        <div className="truncate border-t border-slate-800/80 px-5 py-4 text-xs text-slate-500">
          {user?.email ?? ''}
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-800/80 bg-slate-950/80 px-4 py-3 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 md:hidden"
            aria-label="menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500 text-white">
              <Mail className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">{t('appName')}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden max-w-[16rem] truncate text-xs text-slate-500 sm:block">
              {user?.email ?? ''}
            </span>
            <LanguageToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
