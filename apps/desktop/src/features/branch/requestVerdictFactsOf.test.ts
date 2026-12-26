// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type { PullRequestReviewer, PullRequestState, SessionId } from '@goodboy/types';
import { pullRequestFacts } from '../actions/kinds/pullRequestFacts';
import { evaluatePrMergeReadiness } from '../review/prMergeReadiness';
import { NO_COMMENT_FACTS } from './branchStepOf';
import { requestVerdictFactsOf } from './requestVerdictFactsOf';

const PR: PullRequestState = {
  number: 318,
  title: 'Post one credit for each event',
  url: 'https://example.invalid/318',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'hl/credit-once',
  isDraft: false,
  reviewDecision: 'changes_requested',
  body: '',
  updatedAt: '2026-09-25T00:00:00.000Z',
};

type ReviewerParams = {
  readonly login: string;
  readonly state: PullRequestReviewer['state'];
};

const reviewerOf = ({ login, state }: ReviewerParams): PullRequestReviewer => ({
  person: { login, name: null, avatarUrl: null },
  state,
});

type WaitsParams = {
  readonly people: ReadonlyArray<PullRequestReviewer>;
  readonly decision?: PullRequestState['reviewDecision'];
};

const waitsForOf = ({ people, decision = 'changes_requested' }: WaitsParams) => {
  const facts = {
    ...pullRequestFacts({
      sessionId: brandId<SessionId>({ value: 'session-credit-once' }),
      pr: { ...PR, reviewDecision: decision },
      checks: null,
      comments: [],
      reviews: [],
      viewer: null,
      writeInFlight: null,
      isScribeWriting: false,
      mergeMethods: [],
    }),
    changesRequestedBy: ['Omar-T'],
  };
  return requestVerdictFactsOf({
    pr: PR,
    host: 'github',
    state: 'open',
    step: null,
    facts,
    readiness: evaluatePrMergeReadiness({ facts }),
    reviewers: { people, bots: [] },
    runs: null,
    uncommitted: 0,
    review: {
      accepted: 0,
      replies: 0,
      failed: 0,
      isPushing: false,
      push: { state: 'idle', count: 0 },
    },
    comments: NO_COMMENT_FACTS,
    isAwaitingRun: false,
    conflictFiles: 0,
    onlineCommits: [],
    unreachableSince: null,
    work: null,
    now: 0,
  }).waitsFor;
};

describe('who a request with asked changes waits for', () => {
  const omarPending = reviewerOf({ login: 'omar-t', state: 'pending' });
  const kenjiPending = reviewerOf({ login: 'kenji-w', state: 'pending' });

  it('waits for the reviewer who asked and was asked again, whatever the case of the name', () => {
    expect(waitsForOf({ people: [omarPending, kenjiPending] })).toEqual(['omar-t']);
  });

  it('waits for nobody while a reviewer still asks for changes', () => {
    expect(
      waitsForOf({
        people: [omarPending, reviewerOf({ login: 'nadia-p', state: 'changes_requested' })],
      }),
    ).toEqual([]);
  });

  it('never counts a reviewer who asked for nothing', () => {
    expect(waitsForOf({ people: [kenjiPending] })).toEqual([]);
  });

  it('waits for everybody asked when no change was asked', () => {
    expect(waitsForOf({ people: [omarPending, kenjiPending], decision: null })).toEqual([
      'omar-t',
      'kenji-w',
    ]);
  });
});
