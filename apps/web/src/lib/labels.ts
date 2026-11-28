import type { TranslationKey } from './i18n';

export const providerLabelKeys: Record<string, TranslationKey> = {
  gmail: 'providerGmail',
  hotmail: 'providerHotmail',
  outlook: 'providerOutlook',
  yahoo: 'providerYahoo',
  other: 'providerOther',
};

export const accountStatusLabelKeys: Record<string, TranslationKey> = {
  active: 'statusActive',
  disabled: 'statusDisabledAccount',
  burned: 'statusBurned',
};

export const categoryLabelKeys: Record<string, TranslationKey> = {
  ai: 'categoryAi',
  ide: 'categoryIde',
  other: 'categoryOther',
};

export const reasonLabelKeys: Record<string, TranslationKey> = {
  usage: 'reasonUsage',
  weekly: 'reasonWeekly',
  custom: 'reasonCustom',
  error: 'reasonError',
};

export function stateTextClass(state: string): string {
  if (state === 'available') return 'text-emerald-300';
  if (state === 'cooling') return 'text-amber-300';
  return 'text-slate-400';
}

export function stateDotClass(state: string): string {
  if (state === 'available') return 'bg-emerald-400';
  if (state === 'cooling') return 'bg-amber-400';
  return 'bg-slate-500';
}
