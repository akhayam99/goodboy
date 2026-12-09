import { MONITORING_ALERT_THRESHOLDS } from '@goodboy/core/monitoring';

type EncodeParams = {
  readonly streaks: Readonly<Record<string, number>>;
};

type DecodeParams = {
  readonly text: string;
};

const ENTRY_SEPARATOR = ';';
const COUNT_SEPARATOR = '|';

export const hotStreaksTextOf = ({ streaks }: EncodeParams): string =>
  Object.entries(streaks)
    .filter(([, count]) => count >= MONITORING_ALERT_THRESHOLDS.hotReadings)
    .map(([key, count]) => `${key}${COUNT_SEPARATOR}${count}`)
    .sort()
    .join(ENTRY_SEPARATOR);

export const hotStreaksOfText = ({ text }: DecodeParams): Readonly<Record<string, number>> => {
  const streaks: Record<string, number> = {};
  for (const entry of text.split(ENTRY_SEPARATOR)) {
    const at = entry.lastIndexOf(COUNT_SEPARATOR);
    const count = Number(entry.slice(at + 1));
    if (at > 0 && Number.isFinite(count)) {
      streaks[entry.slice(0, at)] = count;
    }
  }
  return streaks;
};
