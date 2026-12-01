// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import type { ScribeWork } from '../../store/slices/scribe/types';
import { scribeRequestOf } from './scribeRequestOf';

const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger' });
const KEY = 'pr:mount-ledger';

const workOf = (overrides: Partial<ScribeWork>): Record<string, ScribeWork> => ({
  [KEY]: {
    key: KEY,
    sessionId: brandId<SessionId>({ value: 'session-ledger' }),
    mountId: MOUNT_ID,
    agentId: null,
    task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: false, base: null },
    status: 'writing',
    output: null,
    error: null,
    pullRequest: null,
    updatedAt: 0,
    ...overrides,
  },
});

describe('scribeRequestOf', () => {
  it.each(['ready', 'creating'] as const)('reads %s with no error', (status) => {
    expect(
      scribeRequestOf({ scribeWork: workOf({ status, error: 'old' }), mountId: MOUNT_ID }),
    ).toEqual({ scribe: status, scribeError: null });
  });

  it('reads a writing job with no error on a fresh request', () => {
    expect(
      scribeRequestOf({ scribeWork: workOf({ status: 'writing' }), mountId: MOUNT_ID }),
    ).toEqual({ scribe: 'writing', scribeError: null });
  });

  it('reads a writing job with the note a Stop that could not confirm left', () => {
    expect(
      scribeRequestOf({
        scribeWork: workOf({
          status: 'writing',
          error: "Couldn't stop the writing. Stop it again.",
        }),
        mountId: MOUNT_ID,
      }),
    ).toEqual({ scribe: 'writing', scribeError: "Couldn't stop the writing. Stop it again." });
  });

  it('reads a failed job with the reason it stored', () => {
    expect(
      scribeRequestOf({
        scribeWork: workOf({ status: 'failed', error: 'Scribe wrote no text.' }),
        mountId: MOUNT_ID,
      }),
    ).toEqual({ scribe: 'failed', scribeError: 'Scribe wrote no text.' });
  });

  it('never leaves a failed job without a line to show', () => {
    expect(
      scribeRequestOf({ scribeWork: workOf({ status: 'failed' }), mountId: MOUNT_ID }),
    ).toEqual({ scribe: 'failed', scribeError: "Scribe couldn't open the pull request." });
  });

  it('reads nothing for a job that opened the pull request, or none at all', () => {
    const none = { scribe: null, scribeError: null };

    expect(
      scribeRequestOf({ scribeWork: workOf({ status: 'created' }), mountId: MOUNT_ID }),
    ).toEqual(none);
    expect(scribeRequestOf({ scribeWork: {}, mountId: MOUNT_ID })).toEqual(none);
  });
});
