// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ProjectId } from '@goodboy/types';
import type { BranchScanEntry } from '../../../store/slices/branch-cleanup';
import type { ProjectBranch } from '../../worktree/branchCleanup';
import { branchesToCleanOf } from './branchesToCleanOf';

const NOW = Date.parse('2026-12-09T10:00:00.000Z');
const DAY_S = 24 * 60 * 60;
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });
const RELAY = brandId<ProjectId>({ value: 'project-notify-relay' });
const PAYMENTS = brandId<ProjectId>({ value: 'project-payments-api' });

const branch = (patch: Partial<ProjectBranch>): ProjectBranch => ({
  name: 'goodboy/ledger-close',
  sha: 'abc',
  authorEmail: 'dev@harborline.test',
  lastCommitAt: NOW / 1000 - DAY_S,
  location: 'on-origin',
  mergeState: { kind: 'merged-via-pr' },
  isSafeToDelete: true,
  behind: null,
  ...patch,
});

const ready = (branches: ReadonlyArray<ProjectBranch>): BranchScanEntry => ({
  status: 'ready',
  scan: { userEmail: 'dev@harborline.test', branches },
  goodboy: [],
});

describe('branchesToCleanOf', () => {
  it('counts the safe branches and the ones that need a look across the projects', () => {
    const result = branchesToCleanOf({
      projectIds: [LEDGER, RELAY],
      now: NOW,
      scans: {
        [LEDGER]: ready([
          branch({ name: 'goodboy/a' }),
          branch({ name: 'goodboy/b', mergeState: { kind: 'no-own-commits' } }),
          branch({
            name: 'goodboy/c',
            isSafeToDelete: false,
            mergeState: { kind: 'not-merged', ahead: 3 },
            location: 'local-only',
            lastCommitAt: NOW / 1000 - 45 * DAY_S,
          }),
        ]),
        [RELAY]: ready([
          branch({
            name: 'goodboy/d',
            isSafeToDelete: false,
            mergeState: { kind: 'not-merged', ahead: 1 },
          }),
        ]),
      },
    });

    expect(result).toEqual({
      safeCount: 2,
      needsLookCount: 1,
      scannedCount: 2,
      isScanning: false,
      failedCount: 0,
    });
  });

  it('says a project is still scanned, or failed, without counting its branches', () => {
    const result = branchesToCleanOf({
      projectIds: [LEDGER, RELAY, PAYMENTS],
      now: NOW,
      scans: {
        [LEDGER]: ready([branch({})]),
        [RELAY]: { status: 'loading' },
        [PAYMENTS]: { status: 'failed', message: 'repo missing' },
      },
    });

    expect(result.safeCount).toBe(1);
    expect(result.isScanning).toBe(true);
    expect(result.failedCount).toBe(1);
    expect(result.scannedCount).toBe(1);
  });

  it('is scanning while a project has no scan yet, and clean with no project', () => {
    expect(branchesToCleanOf({ projectIds: [LEDGER], scans: {}, now: NOW }).isScanning).toBe(true);
    expect(branchesToCleanOf({ projectIds: [], scans: {}, now: NOW })).toEqual({
      safeCount: 0,
      needsLookCount: 0,
      scannedCount: 0,
      isScanning: false,
      failedCount: 0,
    });
  });
});
