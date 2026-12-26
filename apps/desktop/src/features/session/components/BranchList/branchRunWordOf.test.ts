import { describe, expect, it } from 'vitest';
import { brandId, type MountId } from '@goodboy/types';
import type { RebaseAllBranch } from '../../../../store/slices/rebaseAll/types';
import { branchRunWordOf } from './branchRunWordOf';

const branchOf = ({ state }: Pick<RebaseAllBranch, 'state'>): RebaseAllBranch => ({
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  projectName: 'ledger-core',
  branch: 'hl/export-batch',
  state,
  message: null,
});

const BASE = {
  isSettled: false,
  isRebaseStopped: false,
  isBatchSettled: false,
  work: null,
  run: null,
  conflictFiles: [],
} as const;

describe('branchRunWordOf during a single rebase', () => {
  it('says the word of the running rebase with its step', () => {
    const said = branchRunWordOf({
      ...BASE,
      rebase: null,
      work: {
        word: 'Replaying',
        step: '2 of 5',
        seconds: 8,
        detail: '2 of 5 · 8s',
        label: 'Replaying 2 of 5 · 8s',
        canStop: false,
      },
    });

    expect(said).toMatchObject({
      word: 'Replaying',
      reason: '2 of 5 · 8s',
    });
  });
});

describe('branchRunWordOf during a run claimed by a menu', () => {
  it('says the word of a push from the right click menu, with the seconds', () => {
    const said = branchRunWordOf({
      ...BASE,
      rebase: null,
      run: { actionId: 'diff.push', word: 'Pushing…', seconds: 6 },
    });

    expect(said).toMatchObject({ word: 'Pushing… 6s' });
  });

  it('leaves the rebase word to the one rebase fact', () => {
    const said = branchRunWordOf({
      ...BASE,
      rebase: null,
      work: {
        word: 'Replaying',
        step: null,
        seconds: null,
        detail: null,
        label: 'Replaying',
        canStop: false,
      },
      run: { actionId: 'diff.rebase', word: 'Rebasing…', seconds: null },
    });

    expect(said).toMatchObject({ word: 'Replaying' });
  });
});

describe('branchRunWordOf during a Rebase all', () => {
  it('says Rebasing while its turn runs', () => {
    expect(branchRunWordOf({ ...BASE, rebase: branchOf({ state: 'rebasing' }) })).toMatchObject({
      word: 'Rebasing',
    });
  });

  it('says Lead resolving with the file when one file is left', () => {
    const said = branchRunWordOf({
      ...BASE,
      rebase: branchOf({ state: 'auto' }),
      isRebaseStopped: true,
      conflictFiles: ['src/retry/backoff.ts'],
    });

    expect(said).toMatchObject({
      word: 'Lead resolving',
      reason: 'The Lead resolves 1 file: src/retry/backoff.ts',
    });
  });

  it('counts the files when several are left', () => {
    const said = branchRunWordOf({
      ...BASE,
      rebase: branchOf({ state: 'auto' }),
      isRebaseStopped: true,
      conflictFiles: ['src/a.ts', 'src/b.ts'],
    });

    expect(said?.reason).toBe('The Lead resolves 2 files');
  });

  it('says Rebase stopped while the Lead has not started on it', () => {
    expect(branchRunWordOf({ ...BASE, rebase: branchOf({ state: 'auto' }) })).toMatchObject({
      word: 'Rebase stopped',
      tone: 'danger',
      reason: 'Waiting for the Lead',
    });
  });

  it('says Rebased by the Lead until the batch settles, then nothing', () => {
    const rebase = branchOf({ state: 'auto' });

    expect(branchRunWordOf({ ...BASE, rebase, isSettled: true })).toMatchObject({
      word: 'Rebased by the Lead',
    });
    expect(branchRunWordOf({ ...BASE, rebase, isSettled: true, isBatchSettled: true })).toBeNull();
  });

  it('says Failed with the reason says Rebased until git shows it, then nothing', () => {
    expect(
      branchRunWordOf({
        ...BASE,
        rebase: { ...branchOf({ state: 'failed' }), message: 'Offline' },
      }),
    ).toMatchObject({ word: 'Failed', reason: 'Offline' });
    expect(branchRunWordOf({ ...BASE, rebase: branchOf({ state: 'rebased' }) })?.word).toBe(
      'Rebased',
    );
    expect(
      branchRunWordOf({ ...BASE, rebase: branchOf({ state: 'rebased' }), isSettled: true }),
    ).toBeNull();
    expect(branchRunWordOf({ ...BASE, rebase: branchOf({ state: 'queued' }) })?.word).toBe(
      'Queued',
    );
  });
});
