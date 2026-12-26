// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { NO_VERDICT_FACTS, requestVerdictOf, type RequestVerdictFacts } from './requestVerdictOf';

type Row = {
  readonly name: string;
  readonly facts: Partial<RequestVerdictFacts>;
  readonly kind: string;
  readonly long: string;
  readonly short: string;
  readonly tone: string;
};

const verdictOf = (facts: Partial<RequestVerdictFacts>) =>
  requestVerdictOf({ facts: { ...NO_VERDICT_FACTS, ...facts } });

const ROWS: ReadonlyArray<Row> = [
  {
    name: 'the host does not answer',
    facts: { isReachable: false, readAt: '14:02', step: 'merge' },
    kind: 'unread',
    long: "GitHub can't be reached. This is from 14:02",
    short: 'Not read',
    tone: 'neutral',
  },
  {
    name: 'merged',
    facts: { state: 'merged', step: 'removeWorktree', settledAge: '2m ago' },
    kind: 'merged',
    long: 'Merged into main 2m ago',
    short: 'Merged',
    tone: 'merged',
  },
  {
    name: 'closed',
    facts: { state: 'closed', step: 'reopen' },
    kind: 'closed',
    long: 'Closed without merging',
    short: 'Closed',
    tone: 'danger',
  },
  {
    name: 'queued',
    facts: { state: 'queued', queuePosition: 2 },
    kind: 'queued',
    long: 'In merge queue, 2nd',
    short: 'In merge queue',
    tone: 'warning',
  },
  {
    name: 'GitLab holds it for a comment on no line',
    facts: { host: 'gitlab', review: 'approved', isHeldByThreads: true },
    kind: 'toFix',
    long: "Can't merge yet: comments open on GitLab",
    short: 'Comments open on GitLab',
    tone: 'warning',
  },
  {
    name: 'GitLab holds it and nobody was asked',
    facts: { host: 'gitlab', step: 'requestReview', isHeldByThreads: true },
    kind: 'toFix',
    long: "Can't merge yet: comments open on GitLab",
    short: 'Comments open on GitLab',
    tone: 'warning',
  },
  {
    name: 'GitLab holds it and comments on files wait too',
    facts: { host: 'gitlab', step: 'fixComments', comments: 2, isHeldByThreads: true },
    kind: 'toFix',
    long: "Can't merge yet: 2 comments",
    short: '2 comments to fix',
    tone: 'warning',
  },
  {
    name: 'auto-merge is on',
    facts: { isAutoMerge: true, checks: 'pending', checksDone: 5, checksTotal: 7 },
    kind: 'armed',
    long: 'Merges by itself when the checks pass, 5 of 7 done',
    short: 'Merges when checks pass',
    tone: 'info',
  },
  {
    name: 'a push goes up',
    facts: { step: 'push', isPushing: true, unpushed: 2 },
    kind: 'pushing',
    long: 'Pushing 2 commits',
    short: 'Pushing',
    tone: 'info',
  },
  {
    name: 'a file is not committed',
    facts: { step: 'commit', uncommitted: 1, unpushed: 3 },
    kind: 'toCommit',
    long: '1 file not committed · 3 commits wait to go online',
    short: '1 file not committed',
    tone: 'warning',
  },
  {
    name: 'files are not committed and nothing waits',
    facts: { step: 'commit', uncommitted: 2 },
    kind: 'toCommit',
    long: '2 files not committed',
    short: '2 files not committed',
    tone: 'warning',
  },
  {
    name: 'a question',
    facts: { step: 'answer' },
    kind: 'question',
    long: 'An agent asks you something',
    short: 'Asks you',
    tone: 'warning',
  },
  {
    name: 'an agent works',
    facts: { step: 'working', work: 'An agent fixes 2 comments' },
    kind: 'working',
    long: 'An agent fixes 2 comments',
    short: 'Running',
    tone: 'info',
  },
  {
    name: 'fixes wait',
    facts: { step: 'apply', waitingFixes: 2 },
    kind: 'fixes',
    long: '2 fixes wait for you',
    short: '2 fixes ready',
    tone: 'warning',
  },
  {
    name: 'a draft',
    facts: { state: 'draft', step: 'markReady' },
    kind: 'draft',
    long: "Draft. Reviewers aren't told yet",
    short: 'Draft',
    tone: 'draft',
  },
  {
    name: 'a draft with a failed check keeps the draft word',
    facts: { state: 'draft', step: 'fixChecks', checks: 'failing', failingChecks: 1 },
    kind: 'draft',
    long: 'Draft, with 1 failed check',
    short: 'Draft, 1 check failed',
    tone: 'draft',
  },
  {
    name: 'comments and a check to fix',
    facts: { step: 'fixComments', comments: 2, checks: 'failing', failingChecks: 1 },
    kind: 'toFix',
    long: "Can't merge yet: 2 comments and 1 check",
    short: '1 check failed',
    tone: 'danger',
  },
  {
    name: 'three things name two and count the rest',
    facts: {
      step: 'fixComments',
      comments: 2,
      checks: 'failing',
      failingChecks: 1,
      hasConflicts: true,
    },
    kind: 'toFix',
    long: "Can't merge yet: 2 comments, 1 check and 1 more",
    short: '1 check failed',
    tone: 'danger',
  },
  {
    name: 'commits are only here',
    facts: { step: 'push', unpushed: 2 },
    kind: 'toPush',
    long: '2 commits wait to go online',
    short: 'Not pushed',
    tone: 'warning',
  },
  {
    name: 'conflicts',
    facts: { hasConflicts: true, conflictFiles: 2 },
    kind: 'conflicts',
    long: 'Conflicts with main in 2 files',
    short: 'Conflicts',
    tone: 'warning',
  },
  {
    name: 'changes are in',
    facts: { step: 'requestReview', review: 'changes_requested', changesBy: ['omar-t'] },
    kind: 'askAgain',
    long: 'omar-t asked for changes, and they are in',
    short: 'Ask again',
    tone: 'warning',
  },
  {
    name: 'nobody was asked',
    facts: { step: 'requestReview' },
    kind: 'notAsked',
    long: 'Nobody has been asked to review it',
    short: 'No review yet',
    tone: 'neutral',
  },
  {
    name: 'checks run and a person is asked',
    facts: { checks: 'pending', waitsFor: ['dana-r'], checksDone: 1, checksTotal: 5 },
    kind: 'waiting',
    long: 'Waiting for checks and dana-r',
    short: 'Checks run',
    tone: 'info',
  },
  {
    name: 'only a person is missing',
    facts: { review: 'review_required', waitsFor: ['dana-r'] },
    kind: 'waiting',
    long: 'Waiting for dana-r',
    short: 'Waits for dana-r',
    tone: 'success',
  },
  {
    name: 'only checks are missing',
    facts: { checks: 'pending', checksDone: 5, checksTotal: 7 },
    kind: 'waiting',
    long: 'Waiting for checks, 5 of 7 done',
    short: 'Checks run',
    tone: 'info',
  },
  {
    name: 'ready',
    facts: { step: 'merge' },
    kind: 'ready',
    long: 'Ready to merge',
    short: 'Ready to merge',
    tone: 'success',
  },
];

describe('requestVerdictOf says one answer for every kind', () => {
  it.each(ROWS)('$name', ({ facts, kind, long, short, tone }) => {
    expect(verdictOf(facts)).toMatchObject({ kind, long, short, tone });
  });

  it('speaks new words of the same kind, and stays silent when a check ends or time passes', () => {
    const waiting = { checks: 'pending', checksTotal: 6 } as const;
    const early = verdictOf({ ...waiting, checksDone: 2 });
    const late = verdictOf({ ...waiting, checksDone: 5 });
    const withReview = verdictOf({ ...waiting, checksDone: 5, waitsFor: ['rio-k'] });

    expect(early.long).not.toBe(late.long);
    expect(late.spoken).toBe(early.spoken);
    expect(withReview.kind).toBe(late.kind);
    expect(withReview.spoken).not.toBe(late.spoken);
    expect(withReview.spoken).toContain('rio-k');
    expect(verdictOf({ state: 'merged', settledAge: '2h ago' }).spoken).toBe(
      verdictOf({ state: 'merged', settledAge: '3h ago' }).spoken,
    );
  });

  it('never says ready while the comments are not read', () => {
    expect(verdictOf({ commentsRead: 'reading' })).toMatchObject({
      kind: 'checking',
      long: 'Reading the comments',
    });
    expect(verdictOf({ commentsRead: 'failed' }).long).toBe("Can't read the comments");
  });

  it('never says ready when the checks cannot be read', () => {
    expect(verdictOf({ checks: 'unknown' }).kind).toBe('checksUnread');
  });

  it('says a pushed fix waits for its run, not that the check needs a fix', () => {
    expect(verdictOf({ checks: 'failing', failingChecks: 1, isAwaitingRun: true }).kind).toBe(
      'waiting',
    );
  });

  it('leaves the merge of a request of somebody else to that person', () => {
    expect(verdictOf({ step: 'review', isOwn: false, author: 'omar-t' })).toMatchObject({
      kind: 'theirs',
      long: 'Ready for omar-t to merge',
    });
  });

  it('names the reason that holds a merge with no other kind', () => {
    expect(verdictOf({ blockedReason: 'Already merging #318' }).long).toBe('Already merging #318');
  });
});
