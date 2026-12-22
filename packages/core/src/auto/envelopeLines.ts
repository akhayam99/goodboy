import type { AutoOutcome } from '@goodboy/db';
import { storedEnvelopeOf, type ChildEnvelope } from './envelope';
import { AUTO_DELIVERY_UNSIGNED_CHARS, AUTO_DELIVERY_UNSIGNED_TAIL_CHARS } from './limits';
import { oneLine } from './oneLine';
import { stripOutcomeLine } from './outcome';
import { isHookFailureOf } from './publish';
import type { DelegationResultV1 } from './result';

const VERDICT_WORD = {
  completed: 'ok',
  failed: 'not ok',
  blocked: 'blocked',
  stopped: null,
  timed_out: 'not ok',
} as const satisfies Record<AutoOutcome, string | null>;

export type VerdictWord = 'ok' | 'not ok' | 'blocked';

type WordParams = {
  readonly outcome: AutoOutcome;
  readonly checksVerdict: 'green' | 'red' | 'not_checked' | null;
  readonly envelope: ChildEnvelope;
};

export const verdictWordOf = ({
  outcome,
  checksVerdict,
  envelope,
}: WordParams): VerdictWord | null => {
  if (checksVerdict === 'red') {
    return 'not ok';
  }
  if (outcome === 'completed' && envelope.verdict === 'not_ok') {
    return 'not ok';
  }
  return VERDICT_WORD[outcome];
};

type ResultParams = {
  readonly result: DelegationResultV1;
};

export const envelopeOfResult = ({ result }: ResultParams): ChildEnvelope | null =>
  storedEnvelopeOf({ value: result.declared.envelope });

export const unsignedReportOf = ({ result }: ResultParams): string =>
  oneLine({
    text: stripOutcomeLine({ text: result.declared.summary }),
    max: AUTO_DELIVERY_UNSIGNED_CHARS - ' ... '.length,
    tail: AUTO_DELIVERY_UNSIGNED_TAIL_CHARS,
  });

export const reportLinesOf = ({ result }: ResultParams): ReadonlyArray<string> => {
  const envelope = envelopeOfResult({ result });
  if (envelope === null) {
    const report = unsignedReportOf({ result });
    return [
      ...(result.outcome === 'stopped' ? [] : ['  no verdict']),
      ...(report === '' ? [] : [`  it said: ${report}`]),
    ];
  }
  const word = verdictWordOf({
    outcome: result.outcome,
    checksVerdict: isHookFailureOf({ publish: result.verified.publish })
      ? 'red'
      : (result.verified.checksRun?.verdict ?? null),
    envelope,
  });
  const said = envelope.said === '' ? '' : `: ${envelope.said}`;
  return [
    ...(word === null ? [] : [`  verdict ${word}${said}`]),
    ...(envelope.needs === '' ? [] : [`  needs: ${envelope.needs}`]),
    ...envelope.notes.map((note) => `  note: ${note}`),
  ];
};

export const reportTextOf = ({ result }: ResultParams): string => {
  const envelope = envelopeOfResult({ result });
  if (envelope === null) {
    const report = unsignedReportOf({ result });
    return report === '' ? 'none' : report;
  }
  const parts = [envelope.said, ...envelope.notes].filter((part) => part !== '');
  return parts.length === 0 ? 'none' : parts.join(' / ');
};
