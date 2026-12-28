import type { Fact, FactCardSpec, FactTone } from '@goodboy/ui';
import { autoChildWordOf } from '../../../../auto/autoChildWordOf';
import type { TraceProgressState } from '../../../../auto/chat/trace/traceProgressStateOf';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { NAMES } from '../../../../../shared/utils/names';
import type { RunSteps } from './runStepsTypes';

type Params = {
  readonly steps: RunSteps;
};

type Look = Readonly<{
  word: string;
  tone: FactTone | null;
  rank: number;
}>;

const MAX_ROWS = 6;
const MAX_NOTES = 3;

const LOOKS = {
  needsYou: { word: NAMES.needsYou, tone: 'warning', rank: 0 },
  failed: { word: NAMES.failed, tone: 'danger', rank: 0 },
  notFinished: { word: NAMES.notFinished, tone: 'warning', rank: 0 },
  stopped: { word: NAMES.stopped, tone: null, rank: 0 },
  leadHandling: { word: autoChildWordOf({ state: 'leadHandling' }), tone: null, rank: 0 },
  running: { word: NAMES.running, tone: null, rank: 1 },
  waiting: { word: NAMES.notStarted, tone: null, rank: 2 },
  done: { word: NAMES.done, tone: null, rank: 3 },
} as const satisfies Readonly<Record<TraceProgressState, Look>>;

export const runStepsCardOf = ({ steps }: Params): FactCardSpec => {
  const shown = new Set(
    steps.rows
      .map(({ state }, index) => ({ index, rank: LOOKS[state].rank }))
      .sort((first, second) => first.rank - second.rank)
      .slice(0, MAX_ROWS)
      .map(({ index }) => index),
  );
  const hiddenRows = steps.rows.length - shown.size;
  const hiddenNotes = steps.notes.length - MAX_NOTES;
  const footnote = [
    ...(hiddenRows > 0 ? [countNoun({ count: hiddenRows, one: 'more step' })] : []),
    ...steps.notes.slice(0, MAX_NOTES),
    ...(hiddenNotes > 0 ? [countNoun({ count: hiddenNotes, one: 'more change' })] : []),
  ].join('. ');
  return {
    title: steps.heading,
    facts: steps.rows.flatMap(({ name, state }, index): ReadonlyArray<Fact> => {
      const { word, tone } = LOOKS[state];
      return shown.has(index) ? [{ label: word, value: name, ...(tone !== null && { tone }) }] : [];
    }),
    ...(footnote !== '' && { footnote }),
  };
};
