import type { Tone } from '@goodboy/ui';
import { countNoun } from '../../../shared/utils/countNoun';
import type { DelegationCardModel } from './delegationCardOf';
import type { DelegationState } from './settledStatusOf';

export type AgentCardVerdict = Readonly<{
  word: 'ok' | 'not ok' | 'blocked';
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

const OK: AgentCardVerdict = { word: 'ok', tone: 'success' };
const NOT_OK: AgentCardVerdict = { word: 'not ok', tone: 'danger' };
const BLOCKED: AgentCardVerdict = { word: 'blocked', tone: 'warning' };

const STATE_VERDICT: Readonly<Partial<Record<DelegationState, AgentCardVerdict>>> = {
  done: OK,
  failed: NOT_OK,
  timedOut: NOT_OK,
  blocked: BLOCKED,
  returned: BLOCKED,
};

const EMPTY: AgentCardLines = {
  verdict: null,
  said: null,
  needs: null,
  changedText: null,
  checksText: null,
  changedPaths: [],
};

const verdictOf = ({ card }: Params): AgentCardVerdict | null => {
  const result = card.result;
  if (result === null || result.envelope === null || card.status.state === 'stopped') {
    return null;
  }
  if (result.checksVerdict === 'red') {
    return NOT_OK;
  }
  if (result.envelope.verdict === 'not_ok') {
    return NOT_OK;
  }
  if (result.envelope.verdict === 'blocked') {
    return BLOCKED;
  }
  return STATE_VERDICT[card.status.state] ?? null;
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
    changedText:
      result.changedFileCount === 0
        ? null
        : countNoun({ count: result.changedFileCount, one: 'file' }),
    checksText:
      result.checksText === null ? claimedChecksTextOf({ card }) : `App ran: ${result.checksText}`,
    changedPaths: result.changedPaths,
  };
};
