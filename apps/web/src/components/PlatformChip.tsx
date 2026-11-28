import { useI18n } from '../lib/i18n';
import { stateTextClass } from '../lib/labels';
import { formatDuration, remainingMs } from '../lib/time';
import type { AccountPlatformSummary } from '../lib/types';

export function PlatformChip({
  item,
  now,
}: {
  item: AccountPlatformSummary;
  now: number;
}) {
  const { t } = useI18n();
  const remaining = remainingMs(item.resetsAt, now);

  const label =
    item.state === 'cooling' && item.resetsAt && remaining > 0
      ? formatDuration(remaining)
      : item.state === 'available'
        ? t('statusAvailable')
        : t('statusDisabled');

  return (
    <span className="pill" title={`${item.name}: ${label}`}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: item.color }}
      />
      <span className="max-w-[7rem] truncate text-slate-300">{item.name}</span>
      <span className={stateTextClass(item.state)}>{label}</span>
    </span>
  );
}
