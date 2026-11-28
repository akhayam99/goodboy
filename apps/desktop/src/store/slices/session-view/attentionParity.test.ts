// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  failureStandingOf,
  isSettledOf,
  settledAtOf,
  type SettleRequest,
} from '@goodboy/core/attention';
import { brandId } from '@goodboy/types';
import type { IsoDateTime, PullRequestState, SessionAttentionReason } from '@goodboy/types';
import { anAgent, aSession, TEST_NOW } from '@goodboy/types/testing';
import { ATTENTION_REASON_META } from '../../../features/session/session-stage';
import { isErrorReason, isHumanInputReason } from './attentionFactsOf';
import { attentionCountOf } from './attentionCountOf';
import { attentionReasonsOf } from './attentionReasonsOf';
import { deriveSessionStage } from './deriveSessionStage';

type ParityCase = {
  readonly name: string;
  readonly session: {
    readonly isErrored: boolean;
    readonly isLive: boolean;
    readonly isBranchless: boolean;
  };
  readonly facts: {
    readonly openQuestions: number;
    readonly fixNeedsYou: number;
    readonly pushFailed: number;
    readonly isCiFailing: boolean;
  };
  readonly settle?: {
    readonly requests: ReadonlyArray<{
      readonly state: 'open' | 'merged' | 'closed' | null;
      readonly mergedAt: number | null;
    }>;
    readonly failedAt: number | null;
    readonly agentStartedAt: number | null;
  };
  readonly isCounted: boolean;
  readonly tone: 'danger' | 'warning' | null;
  readonly reasons: ReadonlyArray<SessionAttentionReason>;
};

type ParityReason = {
  readonly reason: SessionAttentionReason;
  readonly tone: 'danger' | 'warning';
  readonly kind: 'error' | 'human-input' | 'other';
};

type Parity = {
  readonly reasons: ReadonlyArray<ParityReason>;
  readonly memoryOnly: ReadonlyArray<SessionAttentionReason>;
  readonly cases: ReadonlyArray<ParityCase>;
};

const parity: Parity = JSON.parse(
  readFileSync(new URL('../../../../src-tauri/src/attention/parity.json', import.meta.url), 'utf8'),
);

const failingPr: PullRequestState = {
  number: 7,
  title: 'Ship the ledger sync',
  url: 'https://example.test/7',
  state: 'open',
  mergeable: true,
  checks: 'failure',
  baseBranch: 'main',
  headBranch: 'ak/feat',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: TEST_NOW,
};

type CaseParams = {
  readonly parityCase: ParityCase;
};

const isoOf = (ms: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

const settleOf = ({ parityCase }: CaseParams) => {
  const settle = parityCase.settle;
  if (settle === undefined) {
    return { isFailureEnded: false, facts: undefined };
  }
  const requests: ReadonlyArray<SettleRequest> = settle.requests.map((request) => ({
    state: request.state ?? 'unknown',
    mergedAt: request.mergedAt,
  }));
  const threads = [
    ...(parityCase.facts.fixNeedsYou > 0 ? [{ state: 'needs_answer' }] : []),
    ...(parityCase.facts.pushFailed > 0 ? [{ state: 'failed' }] : []),
  ];
  const agentStartedAts = settle.agentStartedAt === null ? [] : [settle.agentStartedAt];
  const isSettled = isSettledOf({ requests, threads, agentStartedAts });
  const settledAt = isSettled ? settledAtOf({ requests, threads }) : null;
  const standing = failureStandingOf({
    agents: parityCase.session.isErrored
      ? [
          anAgent({
            status: 'failed',
            ...(settle.failedAt === null ? {} : { completedAt: isoOf(settle.failedAt) }),
          }),
        ]
      : [],
    settledAt,
  });
  return {
    isFailureEnded: standing.isEnded,
    facts: { isSettled, settledAt, isRunLive: false, unreadAt: null, stoppedRunAt: null },
  };
};

const infoOf = ({ parityCase }: CaseParams) => {
  const { isFailureEnded, facts } = settleOf({ parityCase });
  return deriveSessionStage({
    session: aSession({
      goal: 'Ship the ledger sync',
      state: parityCase.session.isErrored
        ? { kind: 'error', message: 'The agent stopped', failedAt: TEST_NOW }
        : { kind: 'idle', lastActivityAt: TEST_NOW },
    }),
    pr: parityCase.facts.isCiFailing ? failingPr : null,
    hasUnread: false,
    openQuestionCount: parityCase.facts.openQuestions,
    fixNeedsYouCount: parityCase.facts.fixNeedsYou,
    pushFailedCount: parityCase.facts.pushFailed,
    hasRunningAgent: parityCase.session.isLive,
    isBranchless: parityCase.session.isBranchless,
    prFetchState: 'known',
    isFailureEnded,
    ...(facts === undefined ? {} : { settle: facts }),
  });
};

describe('the Rust workspace count and attentionCountOf', () => {
  it('give every reason Rust counts the tone and the kind the registry gives it', () => {
    for (const { reason, tone, kind } of parity.reasons) {
      expect(ATTENTION_REASON_META[reason].tone, reason).toBe(tone);
      expect(isErrorReason({ reason }), reason).toBe(kind === 'error');
      expect(isHumanInputReason({ reason }), reason).toBe(kind === 'human-input');
    }
  });

  it('flags every reason as mirrored or memory only, never both, never neither', () => {
    const mirrored = parity.reasons.map((entry) => entry.reason);
    const all = Object.keys(ATTENTION_REASON_META).sort();

    expect([...mirrored, ...parity.memoryOnly].sort()).toEqual(all);
    expect(all).toHaveLength(17);
    expect(new Set([...mirrored, ...parity.memoryOnly]).size).toBe(all.length);
  });

  it('holds a counted case for every reason Rust generates from the source', () => {
    const covered = new Set(
      parity.cases.filter((parityCase) => parityCase.isCounted).flatMap((entry) => entry.reasons),
    );

    expect(parity.reasons.filter(({ reason }) => !covered.has(reason))).toEqual([]);
  });

  it.each(parity.cases.map((parityCase) => [parityCase.name, parityCase] as const))(
    'agree on: %s',
    (_name, parityCase) => {
      const info = infoOf({ parityCase });
      const counted = attentionCountOf({ items: [{ id: 'session-1', info }] });

      expect(counted.count).toBe(parityCase.isCounted ? 1 : 0);
      expect(counted.tone).toBe(parityCase.tone);
      if (!parityCase.isCounted) {
        return;
      }
      const known = new Set(parity.reasons.map((entry) => entry.reason));
      expect(attentionReasonsOf({ info }).filter((reason) => known.has(reason))).toEqual(
        parityCase.reasons,
      );
    },
  );
});
