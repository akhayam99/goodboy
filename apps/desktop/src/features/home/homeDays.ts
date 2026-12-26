import type { WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { STORAGE_PREFIXES } from '../../shared/lib/storage-keys';
import { storedText } from '../../shared/lib/storedText';
import { dayStartOf } from '../calendar/dayStartOf';

type Days = Readonly<{
  day: number;
  before: number | null;
}>;

type VisitParams = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly openedDayMs: number | null;
};

type TextParams = {
  readonly text: string;
};

const daysOf = ({ text }: TextParams): Days | null => {
  if (text === '') {
    return null;
  }
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) && typeof value['day'] === 'number'
      ? {
          day: value['day'],
          before: typeof value['before'] === 'number' ? value['before'] : null,
        }
      : null;
  } catch {
    return null;
  }
};

export const homeDays = {
  visit: ({ workspaceId, now, openedDayMs }: VisitParams): number | null => {
    const key = `${STORAGE_PREFIXES.homeDays}${workspaceId}`;
    const known = daysOf({ text: storedText.read({ key }) });
    const today = dayStartOf({ at: now });
    if (known !== null && known.day >= today) {
      return known.before;
    }
    const days = [known?.day ?? null, openedDayMs].filter((day) => day !== null);
    const before = days.length === 0 ? null : Math.max(...days);
    storedText.write({ key, text: JSON.stringify({ day: today, before }) });
    return before;
  },
};
