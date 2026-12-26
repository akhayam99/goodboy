// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PrCheckRun, PullRequestReviewer } from '@goodboy/types';
import { NO_VERDICT_FACTS, type RequestVerdictFacts } from '../../../requestVerdictOf';
import { mergeBoxOf, type MergeBoxParams } from './mergeBoxOf';

type RunParams = {
  readonly name: string;
  readonly conclusion: PrCheckRun['conclusion'];
};

const runOf = ({ name, conclusion }: RunParams): PrCheckRun => ({
  name,
  conclusion,
  detailsUrl: null,
  durationMs: null,
});

const PASSING = ['build', 'e2e', 'unit'].map((name) => runOf({ name, conclusion: 'success' }));

type ReviewerParams = {
  readonly login: string;
  readonly state: PullRequestReviewer['state'];
};

const reviewerOf = ({ login, state }: ReviewerParams): PullRequestReviewer => ({
  person: { login, name: null, avatarUrl: null },
  state,
});

const KENJI = reviewerOf({ login: 'kenji-w', state: 'approved' });

type BoxParams = Partial<Omit<MergeBoxParams, 'facts'>> & {
  readonly facts?: Partial<RequestVerdictFacts>;
};

const boxOf = ({ facts = {}, ...rest }: BoxParams) =>
  mergeBoxOf({
    facts: { ...NO_VERDICT_FACTS, checks: 'green', ...facts },
    steps: [],
    runs: PASSING,
    failingNames: [],
    isChecksUnread: false,
    reviewers: [KENJI],
    unresolved: 0,
    unread: 0,
    conflictPaths: [],
    isFitting: true,
    canAskAgain: true,
    ...rest,
  });

const saysOf = ({ ...params }: BoxParams): ReadonlyArray<string> =>
  boxOf(params).rows.map((row) =>
    row.detail === null ? row.title : `${row.title} | ${row.detail}`,
  );

describe('mergeBoxOf', () => {
  it('has no row when nothing is left, and one line for all that passes', () => {
    expect(boxOf({ facts: { review: 'approved' } })).toEqual({
      rows: [],
      passing: ['3 checks passed', 'Approved by kenji-w', 'Fits on main'],
    });
  });

  it('says that GitLab holds the merge, and never that nothing is open', () => {
    const held = { host: 'gitlab', review: 'approved', isHeldByThreads: true } as const;

    expect(saysOf({ facts: held })).toEqual([
      'GitLab wants every comment resolved | Still open on GitLab, not on a line',
    ]);
    expect(saysOf({ facts: held, unresolved: 2 })).toEqual([
      'GitLab wants every comment resolved | 2 open comments on files',
    ]);
  });

  it('holds nothing after a merge or a close', () => {
    for (const state of ['merged', 'closed'] as const) {
      expect(boxOf({ facts: { state } })).toEqual({ rows: [], passing: [] });
    }
  });

  it('puts the rows in the order of the head button, with its step first', () => {
    const box = boxOf({
      facts: {
        review: 'changes_requested',
        changesBy: ['omar-t'],
        comments: 2,
        unpushed: 1,
        checks: 'failing',
        failingChecks: 1,
      },
      steps: ['fixComments', 'push', 'fixChecks'],
      runs: [...PASSING, runOf({ name: 'lint', conclusion: 'failure' })],
      unresolved: 2,
    });

    expect(box.rows.map((row) => [row.id, row.steps])).toEqual([
      ['comments', ['fixComments']],
      ['push', ['push']],
      ['checks', ['fixChecks']],
    ]);
    expect(box.passing[0]).toBe('3 checks passed');
  });

  it('says who asked for changes, and counts what waits for you', () => {
    expect(
      saysOf({
        facts: { review: 'changes_requested', changesBy: ['omar-t'], comments: 2 },
        unresolved: 3,
        unread: 1,
      }),
    ).toEqual(['omar-t asked for changes | 2 comments wait for you · 1 unread']);
    expect(saysOf({ facts: { review: 'approved', comments: 1 }, unresolved: 1 })[0]).toContain(
      '1 comment waits for you',
    );
  });

  it('shows an open comment that waits for nobody as quiet, with no verb', () => {
    const [row] = boxOf({ facts: { review: 'approved' }, unresolved: 1 }).rows;

    expect(row).toMatchObject({ title: '1 open comment', tone: 'neutral', steps: [] });
  });

  it('asks for a new look only when every comment is answered, and never promises a message', () => {
    const facts = { review: 'changes_requested' as const, changesBy: ['omar-t'] };

    expect(saysOf({ facts, steps: ['requestReview'] })).toEqual([
      'omar-t has to look again | Every comment is answered',
    ]);
    expect(saysOf({ facts: { ...facts, host: 'gitlab' }, canAskAgain: false })).toEqual([
      'omar-t has to look again | They see your push on GitLab',
    ]);
    expect(saysOf({ facts: { ...facts, comments: 1 }, unresolved: 1 })).toHaveLength(1);
  });

  it('names one failed check, and counts more than one', () => {
    const lint = runOf({ name: 'lint', conclusion: 'failure' });
    const e2e = runOf({ name: 'e2e', conclusion: 'failure' });
    const facts = { review: 'approved' as const, checks: 'failing' as const };

    expect(boxOf({ facts, runs: [lint] }).rows[0]).toMatchObject({
      title: 'lint failed',
      verbTarget: 'lint',
      failingRuns: [lint],
    });
    expect(saysOf({ facts, runs: [lint, e2e] })).toEqual(['2 checks failed | lint, e2e']);
    expect(saysOf({ facts, runs: null, failingNames: ['lint'] })).toEqual(['lint failed']);
  });

  it('counts the checks that run, and leaves them out of what passes', () => {
    const box = boxOf({
      facts: { review: 'approved', checks: 'pending', checksDone: 5, checksTotal: 7 },
    });

    expect(box.rows[0]).toMatchObject({ title: 'Checks run', detail: '5 of 7 done' });
    expect(box.passing).toEqual(['Approved by kenji-w', 'Fits on main']);
  });

  it('never says a check passes when they could not be read', () => {
    const box = boxOf({
      facts: { review: 'approved', checks: 'unknown' },
      runs: null,
      isChecksUnread: true,
    });

    expect(box.rows[0]?.title).toBe("The checks can't be read");
    expect(box.passing).toEqual(['Approved by kenji-w', 'Fits on main']);
  });

  it('says what the push sends, and names a commit of somebody else first', () => {
    expect(saysOf({ facts: { review: 'approved', unpushed: 2, replies: 2 } })).toEqual([
      '2 commits are only on this Mac | The push also sends 2 replies',
    ]);
    expect(
      saysOf({
        facts: { review: 'approved', unpushed: 2, onlineCommits: [{ author: 'omar-t' }] },
      }),
    ).toEqual(["omar-t pushed 1 commit you don't have | You have 2 commits of your own to push"]);
    expect(saysOf({ facts: { review: 'approved', unpushed: 2, isPushing: true } })).toEqual([
      'Pushing 2 commits',
    ]);
  });

  it('names the files of a conflict and never says it fits', () => {
    const box = boxOf({
      facts: { review: 'approved', hasConflicts: true },
      conflictPaths: ['retryPolicy.ts', 'config.ts'],
      steps: ['resolve'],
    });

    expect(box.rows[0]).toMatchObject({
      title: 'main changed the same lines',
      detail: 'retryPolicy.ts and config.ts',
      opens: 'commits',
    });
    expect(box.passing).not.toContain('Fits on main');
  });

  it('leaves the fit out when nobody could tell', () => {
    expect(boxOf({ facts: { review: 'approved' }, isFitting: false }).passing).toEqual([
      '3 checks passed',
      'Approved by kenji-w',
    ]);
  });

  it('says who was asked, and that nobody was', () => {
    expect(
      saysOf({ facts: { review: 'review_required', waitsFor: ['dana-r'] }, reviewers: [] }),
    ).toEqual(['dana-r was asked | It can merge once they approve']);
    expect(saysOf({ facts: { waitsFor: ['dana-r', 'omar-t'] } })).toEqual([
      'dana-r and omar-t were asked | Not required to merge',
    ]);
    expect(saysOf({ reviewers: [], steps: ['requestReview'] })).toEqual([
      'Nobody has been asked to review it',
    ]);
  });
});
