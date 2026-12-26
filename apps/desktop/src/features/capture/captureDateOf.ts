import { formatClock } from '../../shared/utils/time/formatClock';
import { captureDayTextOf } from './captureDayTextOf';
import type { ClockAmbiguity } from './parse/captureParseTypes';
import { parseCapture } from './parse/parseCapture';

type Params = {
  readonly text: string;
  readonly now: number;
};

export type CaptureDate = Readonly<{
  dueAt: number;
  words: string;
  isDueMoved: boolean;
  clockAmbiguity: ClockAmbiguity | null;
}>;

export const captureDateOf = ({ text, now }: Params): CaptureDate | null => {
  const parsed = parseCapture({ text, now });
  const { dueAt, isDueMoved, isDueDefaulted, clockAmbiguity } = parsed;
  if (dueAt === null || isDueDefaulted) {
    return null;
  }
  const day = captureDayTextOf({ draft: { dueAt }, now }) ?? 'Today';
  return { dueAt, words: `${day}, ${formatClock({ at: dueAt })}`, isDueMoved, clockAmbiguity };
};
