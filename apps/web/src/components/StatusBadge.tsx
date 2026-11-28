import { useI18n, type TranslationKey } from '../lib/i18n';
import { stateDotClass, stateTextClass } from '../lib/labels';

const stateKeys: Record<string, TranslationKey> = {
  available: 'statusAvailable',
  cooling: 'statusCooling',
  disabled: 'statusDisabled',
};

export function StatusBadge({ state }: { state: string }) {
  const { t } = useI18n();

  return (
    <span className="pill">
      <span className={`h-1.5 w-1.5 rounded-full ${stateDotClass(state)}`} />
      <span className={stateTextClass(state)}>
        {t(stateKeys[state] ?? 'statusUnknown')}
      </span>
    </span>
  );
}
