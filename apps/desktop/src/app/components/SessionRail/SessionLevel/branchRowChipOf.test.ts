import { describe, expect, it } from 'vitest';
import { brandId, type MountId } from '@goodboy/types';
import type { RebaseAllBranch } from '../../../../store/slices/rebaseAll/types';
import { branchRowChipOf } from './branchRowChipOf';

const branchOf = ({ state }: Pick<RebaseAllBranch, 'state'>): RebaseAllBranch => ({
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  projectName: 'ledger-core',
  branch: 'hl/export-batch',
  state,
  message: null,
});

const BASE = {
  signal: null,
  isSettled: false,
  isRebaseStopped: false,
  isBatchSettled: false,
  work: null,
  conflictFiles: [],
} as const;

describe('branchRowChipOf during a single rebase', () => {
  it('says the word of the running rebase with its step', () => {
    const chip = branchRowChipOf({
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

    expect(chip).toMatchObject({
      kind: 'rebasing',
      text: 'Replaying',
      reason: '2 of 5 · 8s',
      icon: 'git',
      isBreathing: true,
    });
  });
});

describe('branchRowChipOf during a run claimed by a menu', () => {
  it('says the word of a push from the right click menu, with the seconds', () => {
    const chip = branchRowChipOf({
      ...BASE,
      rebase: null,
      run: { actionId: 'diff.push', word: 'Pushing…', seconds: 6 },
    });

    expect(chip).toMatchObject({ kind: 'working', text: 'Pushing… 6s', isBreathing: true });
  });

  it('leaves the rebase word to the one rebase fact', () => {
    const chip = branchRowChipOf({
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

    expect(chip).toMatchObject({ kind: 'rebasing', text: 'Replaying' });
  });
});

describe('branchRowChipOf during a Rebase all', () => {
  it('says Rebasing with the git icon and a breathing mark', () => {
    expect(branchRowChipOf({ ...BASE, rebase: branchOf({ state: 'rebasing' }) })).toMatchObject({
      text: 'Rebasing',
      icon: 'git',
      isBreathing: true,
    });
  });

  it('says Lead resolving with the file when one file is left', () => {
    const chip = branchRowChipOf({
      ...BASE,
      rebase: branchOf({ state: 'auto' }),
      isRebaseStopped: true,
      conflictFiles: ['src/retry/backoff.ts'],
    });

    expect(chip).toMatchObject({
      text: 'Lead resolving',
      icon: 'auto',
      isBreathing: true,
      reason: 'The Lead resolves 1 file: src/retry/backoff.ts',
    });
  });

  it('counts the files when several are left', () => {
    const chip = branchRowChipOf({
      ...BASE,
      rebase: branchOf({ state: 'auto' }),
      isRebaseStopped: true,
      conflictFiles: ['src/a.ts', 'src/b.ts'],
    });

    expect(chip?.reason).toBe('The Lead resolves 2 files');
  });

  it('says Conflict while Auto has not started on it', () => {
    expect(branchRowChipOf({ ...BASE, rebase: branchOf({ state: 'auto' }) })).toMatchObject({
      text: 'Rebase stopped',
      tone: 'danger',
      reason: 'Waiting for the Lead',
      isBreathing: false,
    });
  });

  it('says Rebased by the Lead until the batch settles, then nothing', () => {
    const rebase = branchOf({ state: 'auto' });

    expect(branchRowChipOf({ ...BASE, rebase, isSettled: true })).toMatchObject({
      text: 'Rebased by the Lead',
      icon: 'auto',
      isBreathing: false,
    });
    expect(branchRowChipOf({ ...BASE, rebase, isSettled: true, isBatchSettled: true })).toBeNull();
  });

  it('says Failed with the reason and keeps the other states quiet', () => {
    expect(
      branchRowChipOf({
        ...BASE,
        rebase: { ...branchOf({ state: 'failed' }), message: 'Offline' },
      }),
    ).toMatchObject({ text: 'Failed', reason: 'Offline' });
    expect(branchRowChipOf({ ...BASE, rebase: branchOf({ state: 'rebased' }) })).toBeNull();
    expect(branchRowChipOf({ ...BASE, rebase: branchOf({ state: 'queued' }) })?.text).toBe(
      'Queued',
    );
  });
});
