import { cutText } from './cutText';
import { stampOf } from './stampOf';
import { VOICE_MEMORY_LIMITS } from './voiceMemoryLimits';
import type { VoiceContextTurn } from './voiceTypes';

type Params = {
  readonly turn: VoiceContextTurn;
  readonly isNewest: boolean;
  readonly isForSummary: boolean;
};

type LinesParams = {
  readonly lines: ReadonlyArray<string> | undefined;
  readonly max: number;
};

type AskedParams = {
  readonly asked: NonNullable<VoiceContextTurn['asked']>;
  readonly isNewest: boolean;
};

const joinedLinesOf = ({ lines, max }: LinesParams): string | null => {
  const kept = (lines ?? [])
    .slice(0, max)
    .map((line) => cutText({ text: line, max: VOICE_MEMORY_LIMITS.lineChars }));
  return kept.length === 0 ? null : kept.join(' | ');
};

const askedPartOf = ({ asked, isNewest }: AskedParams): string => {
  const question = cutText({ text: asked.question, max: VOICE_MEMORY_LIMITS.lineChars });
  const options = joinedLinesOf({ lines: asked.options, max: VOICE_MEMORY_LIMITS.options });
  const head = `asked ${JSON.stringify(question)}${options === null ? '' : ` (options: ${options})`}`;
  if (asked.picked !== null) {
    const picked = cutText({ text: asked.picked, max: VOICE_MEMORY_LIMITS.lineChars });
    return `${head}, picked ${JSON.stringify(picked)}`;
  }
  return isNewest ? `${head}, no reply yet` : head;
};

export const turnLineOf = ({ turn, isNewest, isForSummary }: Params): string => {
  const isTainted = turn.isTainted === true;
  const isModelTextKept = !(isForSummary && isTainted);
  const stamp = turn.at === undefined ? null : stampOf({ at: turn.at });
  const said = cutText({ text: turn.said, max: VOICE_MEMORY_LIMITS.saidChars });
  const reads = joinedLinesOf({ lines: turn.reads, max: VOICE_MEMORY_LIMITS.reads });
  const steps = joinedLinesOf({ lines: turn.steps, max: VOICE_MEMORY_LIMITS.steps });
  const answer =
    turn.answer === undefined || !isModelTextKept
      ? null
      : cutText({ text: turn.answer, max: VOICE_MEMORY_LIMITS.answerChars });
  const asked =
    turn.asked === undefined || !isModelTextKept
      ? null
      : askedPartOf({ asked: turn.asked, isNewest });
  const listed = joinedLinesOf({
    lines: (turn.rows ?? []).map((row, index) => `${index + 1}. ${row.label}`),
    max: VOICE_MEMORY_LIMITS.rows,
  });
  const hasDetail =
    reads !== null || steps !== null || answer !== null || asked !== null || listed !== null;
  const headline = cutText({
    text: isModelTextKept ? turn.headline : turn.outcome,
    max: VOICE_MEMORY_LIMITS.answerChars,
  });
  const outcome = cutText({ text: turn.outcome, max: VOICE_MEMORY_LIMITS.lineChars });
  const head = `Turn${stamp === null ? '' : ` ${stamp}`}: said ${JSON.stringify(said)}`;
  if (!hasDetail) {
    return `${head}, did ${JSON.stringify(headline)}, ${outcome}`;
  }
  const parts = [
    head,
    ...(reads === null ? [] : [`read: ${reads}`]),
    ...(steps === null ? [] : [`did: ${steps}`]),
    ...(answer === null
      ? []
      : [`answered${isTainted ? ' after reading outside text' : ''} ${JSON.stringify(answer)}`]),
    ...(listed === null ? [] : [`listed in this order: ${listed}`]),
    ...(asked === null ? [] : [asked]),
    `ended: ${outcome}`,
  ];
  return parts.join('; ');
};
