import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isRecoveryLeadLine } from '../../auto/chat/isRecoveryLeadLine';
import { answerTextOf } from './answerTextOf';
import type { LeadSpeech, WorkAnswer, WorkAnswerGap } from './workTypes';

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
  gap: WorkAnswerGap | null;
}>;

type GapParams = {
  readonly askedMs: number;
  readonly nextMs: number;
  readonly isReadWithNext: boolean;
  readonly speech: LeadSpeech;
};

const gapOf = ({ askedMs, nextMs, isReadWithNext, speech }: GapParams): WorkAnswerGap | null => {
  const { fromMs, missing } = speech;
  const isBefore = fromMs !== null && nextMs <= fromMs;
  const isCut = missing !== 'gone' && (fromMs === null || askedMs < fromMs);
  if (isBefore || isCut) {
    return missing;
  }
  return isReadWithNext ? 'below' : null;
};

type ReadParams = {
  readonly at: number;
  readonly speech: LeadSpeech;
};

const readAtOf = ({ at, speech }: ReadParams): number =>
  speech.fromMs !== null && at < speech.fromMs
    ? at
    : (speech.readMs.find((readMs) => readMs >= at) ?? at);

export const leadAnswersOf = ({ view, boundaries, speech }: Params): ReadonlyArray<LeadAnswer> => {
  const starts = [Number.NEGATIVE_INFINITY, ...boundaries.map((at) => readAtOf({ at, speech }))];
  return starts.map((fromMs, index): LeadAnswer => {
    const toMs = starts[index + 1] ?? Number.POSITIVE_INFINITY;
    const said = speech.texts.filter(({ startMs }) => startMs >= fromMs && startMs < toMs);
    const gap = gapOf({
      askedMs: boundaries[index - 1] ?? Number.NEGATIVE_INFINITY,
      nextMs: boundaries[index] ?? Number.POSITIVE_INFINITY,
      isReadWithNext: toMs <= fromMs,
      speech,
    });
    const empty = { answer: null, rawText: '', fromMs, toMs, gap };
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
        return { ...empty, answer, rawText: text.text, gap: null };
      }
    }
    return empty;
  });
};
