import { verdictWordOf, type VerdictWord } from '@goodboy/core/auto';
import type { AutoOutcome } from '@goodboy/db';
import type { Tone } from '@goodboy/ui';
import { countNoun } from '../../../shared/utils/countNoun';
import type { DelegationCardModel } from './delegationCardOf';
import type { DelegationState } from './settledStatusOf';

export type AgentCardVerdict = Readonly<{
  word: VerdictWord;
  tone: Tone;
}>;

export type AgentCardLines = Readonly<{
  verdict: AgentCardVerdict | null;
  said: string | null;
  needs: string | null;
  changedText: string | null;
  checksText: string | null;
  changedPaths: ReadonlyArray<string>;
}>;

type Params = {
  readonly card: DelegationCardModel;
};

const TONE: Readonly<Record<VerdictWord, Tone>> = {
  ok: 'success',
  'not ok': 'danger',
  blocked: 'warning',
};

const EMPTY: AgentCardLines = {
  verdict: null,
  said: null,
  needs: null,
  changedText: null,
  checksText: null,
  changedPaths: [],
};

const STATE_OUTCOME: Readonly<Partial<Record<DelegationState, AutoOutcome>>> = {
  done: 'completed',
  failed: 'failed',
  timedOut: 'timed_out',
  stopped: 'stopped',
  blocked: 'blocked',
  returned: 'blocked',
};

const verdictOf = ({ card }: Params): AgentCardVerdict | null => {
  const result = card.result;
  const outcome = result?.outcome ?? STATE_OUTCOME[card.status.state] ?? null;
  if (result === null || result.envelope === null || outcome === null) {
    return null;
  }
  const word = verdictWordOf({
    outcome,
    checksVerdict: result.checksVerdict,
    envelope: result.envelope,
  });
  return word === null ? null : { word, tone: TONE[word] };
};

const claimedChecksTextOf = ({ card }: Params): string | null => {
  const known = (card.result?.checks ?? []).filter((check) => check.status !== 'unknown');
  const harness = known.filter((check) => !check.isClaimed);
  const checks = harness.length > 0 ? harness : known;
  if (checks.length === 0) {
    return null;
  }
  const failed = checks.filter((check) => check.status === 'fail');
  const names = (failed.length > 0 ? failed : checks).map((check) => check.name).join(', ');
  const who = harness.length > 0 ? 'App ran' : 'Agent said';
  return `${who}: ${names} ${failed.length > 0 ? 'failed' : 'passed'}`;
};

const checksTextOf = ({ card }: Params): string | null => {
  const text = card.result?.checksText ?? null;
  if (text === null) {
    return claimedChecksTextOf({ card });
  }
  return card.result?.checksVerdict === 'not_checked' ? text : `App ran: ${text}`;
};

const changedTextOf = ({ card }: Params): string | null => {
  const result = card.result;
  const count = card.result?.changedPaths.length ?? 0;
  if (result === null || count === 0) {
    return null;
  }
  const files = countNoun({ count, one: 'file' });
  const totals = result.totals;
  return totals === null || totals.files !== count
    ? files
    : `${files} +${totals.added} -${totals.removed}`;
};

const saidOf = ({ card }: Params): string | null => {
  const result = card.result;
  if (result === null) {
    return null;
  }
  if (result.envelope !== null) {
    return result.envelope.said === '' ? null : result.envelope.said;
  }
  return result.outcomeLine?.text ?? result.summary ?? result.reasonText;
};

export const agentCardOf = ({ card }: Params): AgentCardLines => {
  const result = card.result;
  if (result === null) {
    return EMPTY;
  }
  const verdict = verdictOf({ card });
  const needs = result.envelope?.needs ?? '';
  return {
    verdict,
    said: saidOf({ card }),
    needs: needs === '' || verdict?.word === 'ok' ? null : needs,
    changedText: changedTextOf({ card }),
    checksText: checksTextOf({ card }),
    changedPaths: result.changedPaths,
  };
};
