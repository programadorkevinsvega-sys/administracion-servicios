import { useI18n } from '../lib/i18n';
import { formatDuration, remainingMs } from '../lib/time';

export function Countdown({
  target,
  now,
}: {
  target: string | null;
  now: number;
}) {
  const { t } = useI18n();

  if (!target) return <span className="text-slate-500">—</span>;

  const remaining = remainingMs(target, now);

  if (remaining <= 0) {
    return <span className="text-emerald-300">{t('statusAvailable')}</span>;
  }

  return <span className="text-amber-300">{formatDuration(remaining)}</span>;
}
