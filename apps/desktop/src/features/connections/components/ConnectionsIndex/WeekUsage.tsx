import type { ProviderLimitWindow } from '@goodboy/types';
import { Meter } from '@goodboy/ui';
import { formatUsedPercent } from '../../../providers/limits/formatUsedPercent';
import { windowTone } from '../../../providers/limits/windowTone';

type Props = {
  readonly windows: ReadonlyArray<ProviderLimitWindow>;
  readonly fallback: string;
};

type WindowParams = {
  readonly windows: ReadonlyArray<ProviderLimitWindow>;
};

const PLACE_WORD: Readonly<Partial<Record<ProviderLimitWindow['kind'], string>>> = {
  weekly: 'of the week',
  fiveHour: 'of 5 hours',
};

const shownWindowOf = ({ windows }: WindowParams): ProviderLimitWindow | null =>
  windows.filter((window) => window.kind === 'weekly')[0] ??
  windows.filter((window) => PLACE_WORD[window.kind] !== undefined)[0] ??
  null;

export const WeekUsage = ({ windows, fallback }: Props) => {
  const window = shownWindowOf({ windows });
  if (window === null) {
    return <span className="truncate text-meta text-muted-foreground">{fallback}</span>;
  }
  const used = window.status === 'reached' ? 1 : (window.usedFraction ?? 0);
  const text = `${formatUsedPercent({ usedFraction: used })} ${PLACE_WORD[window.kind] ?? ''}`;
  return (
    <span className="flex min-w-0 items-center gap-tight">
      <Meter
        label={`Used, ${text}`}
        value={used * 100}
        tone={windowTone({ window })}
        size="xs"
        className="w-14 shrink-0"
      />
      <span className="truncate text-meta tabular-nums text-muted-foreground">{text}</span>
    </span>
  );
};
