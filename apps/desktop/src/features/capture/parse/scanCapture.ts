import type { CaptureToken, Clock, DayMatch, Matched, Relative, Span } from './captureParseTypes';
import { REMIND_PHRASES } from './captureVocabulary';
import { isPhraseAt } from './isPhraseAt';
import { matchClock } from './matchClock';
import { matchDay } from './matchDay';
import { matchRelative } from './matchRelative';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
};

type Hit<Value> = Span & {
  readonly value: Value;
};

type Scan = {
  readonly relative: Hit<Relative> | null;
  readonly day: Hit<DayMatch> | null;
  readonly clock: Hit<Clock> | null;
  readonly remind: Span | null;
};

type RemindParams = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

type HitParams<Value> = {
  readonly index: number;
  readonly found: Matched<Value>;
};

const remindLengthOf = ({ tokens, index }: RemindParams): number => {
  const hit = REMIND_PHRASES.find((words) => isPhraseAt({ tokens, index, words }));
  return hit === undefined ? 0 : hit.length;
};

const hitOf = <Value>({ index, found }: HitParams<Value>): Hit<Value> => ({
  start: index,
  length: found.length,
  value: found.value,
});

export const scanCapture = ({ tokens }: Params): Scan => {
  let relative: Scan['relative'] = null;
  let day: Scan['day'] = null;
  let clock: Scan['clock'] = null;
  let remind: Scan['remind'] = null;
  let index = 0;
  while (index < tokens.length) {
    const remindLength: number = remind === null ? remindLengthOf({ tokens, index }) : 0;
    if (remindLength > 0) {
      remind = { start: index, length: remindLength };
      index += remindLength;
      continue;
    }
    const foundRelative: Matched<Relative> | null =
      relative === null ? matchRelative({ tokens, index }) : null;
    if (foundRelative !== null) {
      relative = hitOf({ index, found: foundRelative });
      index += foundRelative.length;
      continue;
    }
    const foundDay: Matched<DayMatch> | null = day === null ? matchDay({ tokens, index }) : null;
    if (foundDay !== null) {
      day = hitOf({ index, found: foundDay });
      index += foundDay.length;
      continue;
    }
    const foundClock: Matched<Clock> | null = clock === null ? matchClock({ tokens, index }) : null;
    if (foundClock !== null) {
      clock = hitOf({ index, found: foundClock });
      index += foundClock.length;
      continue;
    }
    index += 1;
  }
  return { relative, day, clock, remind };
};
