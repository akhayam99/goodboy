import { describe, expect, it } from 'vitest';
import {
  canPutBackPublish,
  canRetryPublish,
  HOOK_FAILED_TITLE,
  isHookFailureOf,
  isPrePushHookFailureOf,
  isPublishAskedOf,
  publishGateOf,
  publishOfRequest,
  publishOfResult,
  publishFactsOf,
  publishTextOf,
  type ResultPublish,
} from './publish';

const aPublish = (patch: Partial<ResultPublish> = {}): ResultPublish => ({
  mode: 'force',
  state: 'awaiting_confirm',
  branch: 'harborline/fix-ledger',
  sha: 'a1b2c3d4e5f6',
  leaseSha: '0f9e8d7c6b5a',
  backupRef: 'refs/goodboy/backup/b-68/keep-1',
  message: null,
  isRetryable: false,
  isConfirmed: false,
  startedAt: null,
  tries: 0,
  reviewerReportId: null,
  differingFiles: null,
  unseenCommits: null,
  ...patch,
});

describe('the publish gate of a writer', () => {
  it('goes when the agent finished and the checks are green or not run', () => {
    const base = { outcome: 'completed', exit: 'ok', completion: 'done' };
    expect(publishGateOf({ ...base, checksVerdict: 'green' })).toEqual({ kind: 'go' });
    expect(publishGateOf({ ...base, checksVerdict: 'not_checked' })).toEqual({ kind: 'go' });
    expect(publishGateOf({ ...base, checksVerdict: null })).toEqual({ kind: 'go' });
  });

  it('holds on red checks and on work that did not finish', () => {
    const base = { outcome: 'completed', exit: 'ok', completion: 'done' };
    expect(publishGateOf({ ...base, checksVerdict: 'red' })).toEqual({
      kind: 'held',
      message: 'the checks are red',
    });
    expect(publishGateOf({ ...base, outcome: 'failed', checksVerdict: 'green' }).kind).toBe('held');
    expect(publishGateOf({ ...base, exit: 'error', checksVerdict: 'green' }).kind).toBe('held');
    expect(publishGateOf({ ...base, completion: 'partial', checksVerdict: 'green' }).kind).toBe(
      'held',
    );
  });
});

describe('which publish waits for you', () => {
  it('asks a plain push only at Ask', () => {
    const own = { forcePush: 'ask', isOwnBranch: true } as const;
    expect(isPublishAskedOf({ mode: 'push', push: 'ask', ...own })).toBe(true);
    expect(isPublishAskedOf({ mode: 'push', push: 'whenChecksPass', ...own })).toBe(false);
  });

  it('lets a force push go alone only on the run own branch at levels 4 and 5', () => {
    const push = 'whenChecksPass';
    expect(isPublishAskedOf({ mode: 'force', push, forcePush: 'ask', isOwnBranch: true })).toBe(
      true,
    );
    expect(
      isPublishAskedOf({ mode: 'force', push, forcePush: 'ownBranch', isOwnBranch: false }),
    ).toBe(true);
    expect(
      isPublishAskedOf({ mode: 'force', push, forcePush: 'ownBranch', isOwnBranch: true }),
    ).toBe(false);
  });
});

describe('a pre-push hook failure', () => {
  it('is told from a rejected or an unreachable push by its output', () => {
    expect(
      isPrePushHookFailureOf({
        output: "lint: 3 errors\nerror: failed to push some refs to 'origin'",
      }),
    ).toBe(true);
    expect(
      isPrePushHookFailureOf({
        output: 'Command failed with exit code 1\nfailed to push some refs',
      }),
    ).toBe(true);
    expect(
      isPrePushHookFailureOf({
        output: ' ! [rejected] a -> a (non-fast-forward)\nerror: failed to push some refs',
      }),
    ).toBe(false);
    expect(
      isPrePushHookFailureOf({
        output: "fatal: unable to access 'https://x'\nerror: failed to push some refs",
      }),
    ).toBe(false);
    expect(isPrePushHookFailureOf({ output: 'connection reset' })).toBe(false);
  });

  it('is read from the title of a failed record', () => {
    expect(
      isHookFailureOf({
        publish: aPublish({ state: 'failed', message: `${HOOK_FAILED_TITLE}\nlint` }),
      }),
    ).toBe(true);
    expect(isHookFailureOf({ publish: aPublish({ state: 'failed', message: 'other' }) })).toBe(
      false,
    );
    expect(isHookFailureOf({ publish: undefined })).toBe(false);
  });
});

describe('what the card and the digest say about a publish', () => {
  it('says how many files differ from the start on a force push that waits', () => {
    expect(publishTextOf({ publish: aPublish({ differingFiles: 3 }) })).toBe(
      'Waiting for you to confirm the force push of harborline/fix-ledger. 3 files differ from the start',
    );
    expect(publishTextOf({ publish: aPublish({ differingFiles: 1 }) })).toContain(
      '1 file differs from the start',
    );
    expect(publishTextOf({ publish: aPublish({ differingFiles: 0 }) })).toBe(
      'Waiting for you to confirm the force push of harborline/fix-ledger',
    );
  });

  it('says the files and the commits with one set of words for the row and the digest', () => {
    const publish = aPublish({ differingFiles: 3, unseenCommits: 2 });
    expect(publishFactsOf({ publish })).toEqual([
      '3 files differ from the start',
      '2 commits on origin are not in this branch',
    ]);
    expect(publishTextOf({ publish })).toBe(
      'Waiting for you to confirm the force push of harborline/fix-ledger. 3 files differ from the start, 2 commits on origin are not in this branch',
    );
    expect(publishFactsOf({ publish: aPublish({ unseenCommits: 1 }) })).toEqual([
      '1 commit on origin is not in this branch',
    ]);
    expect(publishFactsOf({ publish: aPublish({ unseenCommits: 0 }) })).toEqual([]);
  });

  it('names each state', () => {
    expect(publishTextOf({ publish: aPublish() })).toBe(
      'Waiting for you to confirm the force push of harborline/fix-ledger',
    );
    expect(publishTextOf({ publish: aPublish({ mode: 'push' }) })).toBe(
      'Waiting for you to confirm the push of harborline/fix-ledger at a1b2c3d',
    );
    expect(publishTextOf({ publish: aPublish({ state: 'pushed' }) })).toBe(
      'Force pushed harborline/fix-ledger at a1b2c3d, the earlier origin version is kept as a backup',
    );
    expect(publishTextOf({ publish: aPublish({ state: 'pushed', backupRef: null }) })).toBe(
      "Force pushed harborline/fix-ledger at a1b2c3d, it wasn't on origin before",
    );
    expect(publishTextOf({ publish: aPublish({ state: 'pushed', mode: 'push' }) })).toBe(
      'Pushed harborline/fix-ledger at a1b2c3d',
    );
    expect(publishTextOf({ publish: aPublish({ state: 'pushing', mode: 'push' }) })).toBe(
      'Pushing harborline/fix-ledger at a1b2c3d',
    );
    expect(publishTextOf({ publish: aPublish({ state: 'declined' }) })).toBe(
      'Not pushed: you declined the push of harborline/fix-ledger',
    );
    expect(publishTextOf({ publish: aPublish({ state: 'put_back' }) })).toBe(
      'Force push undone: origin has harborline/fix-ledger as it was before the agent started',
    );
    expect(
      publishTextOf({ publish: aPublish({ state: 'failed', message: 'the checks are red' }) }),
    ).toBe('Not pushed: the checks are red');
  });
});

describe('what a publish offers next', () => {
  it('offers a retry once, only for a failure that can pass', () => {
    const failed = aPublish({ state: 'failed', isRetryable: true, tries: 1 });
    expect(canRetryPublish({ publish: failed })).toBe(true);
    expect(canRetryPublish({ publish: { ...failed, tries: 2 } })).toBe(false);
    expect(canRetryPublish({ publish: { ...failed, isRetryable: false } })).toBe(false);
    expect(canRetryPublish({ publish: aPublish({ state: 'pushed', isRetryable: true }) })).toBe(
      false,
    );
  });

  it('offers put back only after a force push that kept a backup', () => {
    expect(canPutBackPublish({ publish: aPublish({ state: 'pushed' }) })).toBe(true);
    expect(canPutBackPublish({ publish: aPublish({ state: 'pushed', mode: 'push' }) })).toBe(false);
    expect(canPutBackPublish({ publish: aPublish({ state: 'pushed', backupRef: null }) })).toBe(
      false,
    );
    expect(canPutBackPublish({ publish: aPublish({ state: 'put_back' }) })).toBe(false);
  });
});

describe('reading a publish back', () => {
  it('reads the record of a stored result and nothing from a bad one', () => {
    const publish = aPublish({ state: 'failed', message: 'x', tries: 1, isRetryable: true });
    expect(publishOfResult({ result: { verified: { publish } } })).toEqual(publish);
    expect(publishOfResult({ result: { verified: { publish: { state: 'sent' } } } })).toBeNull();
    expect(publishOfResult({ result: { verified: {} } })).toBeNull();
    expect(publishOfResult({ result: null })).toBeNull();
  });

  it('reads when a push started and an unknown start as null', () => {
    const started = aPublish({ state: 'pushing', isConfirmed: true, startedAt: 1_700_000_000_000 });
    const readStarted = publishOfResult({ result: { verified: { publish: started } } });
    const unnamed = { ...started, startedAt: 'yesterday' };
    const readUnnamed = publishOfResult({ result: { verified: { publish: unnamed } } });
    expect(readStarted?.startedAt).toBe(1_700_000_000_000);
    expect(readUnnamed?.startedAt).toBeNull();
  });

  it('reads the publish a delegation was asked for from its request', () => {
    expect(
      publishOfRequest({
        request: { publish: { mode: 'push', reviewerReportId: 'artifact-report-1' } },
      }),
    ).toEqual({ mode: 'push', reviewerReportId: 'artifact-report-1' });
    expect(publishOfRequest({ request: { publish: { mode: 'merge' } } })).toBeNull();
    expect(publishOfRequest({ request: {} })).toBeNull();
  });
});
