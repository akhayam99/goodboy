import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isRecoveryLeadLine } from '../../auto/chat/isRecoveryLeadLine';
import { answerTextOf } from './answerTextOf';
import type { LeadSpeech, WorkAnswer } from './workTypes';

type Params = {
  readonly view: AutoTreeView;
  readonly boundaries: ReadonlyArray<number>;
  readonly speech: LeadSpeech;
};

export type LeadAnswer = Readonly<{
  answer: WorkAnswer | null;
  rawText: string;
  fromMs: number;
  toMs: number;
  isAnsweredBelow: boolean;
}>;

type ReadParams = {
  readonly at: number;
  readonly speech: LeadSpeech;
};

const readAtOf = ({ at, speech }: ReadParams): number =>
  speech.readMs.find((readMs) => readMs >= at) ?? at;

export const leadAnswersOf = ({ view, boundaries, speech }: Params): ReadonlyArray<LeadAnswer> => {
  const starts = [Number.NEGATIVE_INFINITY, ...boundaries.map((at) => readAtOf({ at, speech }))];
  return starts.map((fromMs, index): LeadAnswer => {
    const toMs = starts[index + 1] ?? Number.POSITIVE_INFINITY;
    const said = speech.texts.filter(({ startMs }) => startMs >= fromMs && startMs < toMs);
    const empty = { answer: null, rawText: '', fromMs, toMs, isAnsweredBelow: toMs <= fromMs };
    for (let last = said.length - 1; last >= 0; last -= 1) {
      const text = said[last];
      if (text === undefined) {
        continue;
      }
      const isRecovery = isRecoveryLeadLine({
        view,
        text: text.text,
        atMs: text.startMs,
        prevAtMs: said[last - 1]?.startMs ?? fromMs,
        nextAtMs: said[last + 1]?.startMs ?? toMs,
      });
      const answer = isRecovery ? null : answerTextOf({ text: text.text });
      if (answer !== null) {
        return { ...empty, answer, rawText: text.text };
      }
    }
    return empty;
  });
};
