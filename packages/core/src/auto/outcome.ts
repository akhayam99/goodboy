import type { AutoOutcome } from '@goodboy/db';
import { canonicalizeMarkers } from '../context/canonicalizeMarkers';
import { maskCode } from '../context/maskCode';
import { scanOutcome } from '../context/scanOutcome';
import { withoutOutcome } from '../context/withoutOutcome';
import type { ResultCheck, ResultChecksRun } from './result';

export const OUTCOME_MAX_CHARS = 100;

const ELLIPSIS = '...';
const WHITESPACE_RE = /\s+/g;
const TRAILING_STOP_RE = /[.\s]+$/;
const BLANK_LINES_RE = /\n{3,}/g;

export type OutcomeTone = 'success' | 'danger' | 'warning' | 'neutral';

export type OutcomeLine = Readonly<{
  text: string;
  tone: OutcomeTone;
  source: 'model' | 'facts';
}>;

type TextParams = {
  readonly text: string;
};

export const capOutcomeText = ({ text }: TextParams): string => {
  const flat = text.replace(WHITESPACE_RE, ' ').trim();
  if (flat.length <= OUTCOME_MAX_CHARS) {
    return flat;
  }
  const head = flat.slice(0, OUTCOME_MAX_CHARS - ELLIPSIS.length).replace(TRAILING_STOP_RE, '');
  return `${head}${ELLIPSIS}`;
};

export const parseOutcomeLine = ({ text: rawText }: TextParams): string | null => {
  const masked = maskCode({ text: rawText });
  const text = canonicalizeMarkers({ text: masked.text });
  let found: string | null = null;
  for (const block of scanOutcome({ text }).blocks) {
    const body = capOutcomeText({ text: block.body });
    if (body !== '') {
      found = body;
    }
  }
  return found === null ? null : masked.restore({ text: found });
};

export const textAfterOutcomeLine = ({ text: rawText }: TextParams): string | null => {
  const masked = maskCode({ text: rawText });
  const text = canonicalizeMarkers({ text: masked.text });
  let end: number | null = null;
  for (const block of scanOutcome({ text }).blocks) {
    if (capOutcomeText({ text: block.body }) !== '') {
      end = block.end;
    }
  }
  return end === null ? null : masked.restore({ text: text.slice(end) });
};

export const stripOutcomeLine = ({ text: rawText }: TextParams): string => {
  const masked = maskCode({ text: rawText });
  const text = canonicalizeMarkers({ text: masked.text });
  return masked.restore({
    text: withoutOutcome({ text }).replace(BLANK_LINES_RE, '\n\n').trim(),
  });
};

export type OutcomeLineParams = Readonly<{
  modelLine: string | null;
  outcome: AutoOutcome | null;
  checksRun?: ResultChecksRun | null;
  checks?: ReadonlyArray<ResultCheck>;
  failure?: string | null;
}>;

const OUTCOME_TEXT = {
  completed: 'Done',
  failed: 'Failed',
  blocked: 'Blocked',
  stopped: 'Stopped',
  timed_out: 'Timed out',
} satisfies Record<AutoOutcome, string>;

const OUTCOME_TONE = {
  completed: 'success',
  failed: 'danger',
  blocked: 'warning',
  stopped: 'neutral',
  timed_out: 'danger',
} satisfies Record<AutoOutcome, OutcomeTone>;

type FactsParams = {
  readonly text: string;
  readonly tone: OutcomeTone;
};

const factsLine = ({ text, tone }: FactsParams): OutcomeLine => ({
  text: capOutcomeText({ text }),
  tone,
  source: 'facts',
});

export const outcomeLineOf = ({
  modelLine,
  outcome,
  checksRun = null,
  checks = [],
  failure = null,
}: OutcomeLineParams): OutcomeLine | null => {
  if (checksRun !== null && checksRun.verdict === 'red') {
    const redCount = checks.filter((check) => check.status === 'fail').length;
    return factsLine({ text: `Checks failed: ${Math.max(redCount, 1)}`, tone: 'danger' });
  }
  const line = modelLine === null ? '' : capOutcomeText({ text: modelLine });
  if (outcome === null) {
    return line === '' ? null : { text: line, tone: 'neutral', source: 'model' };
  }
  if (line !== '') {
    return { text: line, tone: OUTCOME_TONE[outcome], source: 'model' };
  }
  const reason =
    outcome === 'completed' || failure === null ? '' : capOutcomeText({ text: failure });
  const text = reason === '' ? OUTCOME_TEXT[outcome] : `${OUTCOME_TEXT[outcome]}: ${reason}`;
  return factsLine({ text, tone: OUTCOME_TONE[outcome] });
};
