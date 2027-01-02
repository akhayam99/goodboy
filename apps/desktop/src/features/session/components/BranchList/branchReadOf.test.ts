import { describe, expect, it } from 'vitest';
import type { GitDistance } from '@goodboy/types';
import { branchPushStateOf } from '../../../../shared/lib/branchPushState';
import { distanceAhead } from '../../../../shared/lib/gitStatus';
import { branchFactsOf } from '../../central/branches/branchFactsOf';
import { branchEntriesOf, type BranchEntry } from '../../central/branches/branchStoryOf';
import { aMountRow } from '../../central/branches/testing/aMountRow';
import { branchReadOf } from './branchReadOf';

const STATUS_FAILED: GitDistance = { kind: 'unknown', reason: 'status-read-failed' };
const COMPARE_FAILED: GitDistance = { kind: 'unknown', reason: 'rev-list-failed' };
const NO_BASE: GitDistance = { kind: 'unknown', reason: 'main-ref-unresolved' };
const NEVER_PUSHED: GitDistance = { kind: 'unknown', reason: 'no-upstream' };
const LEVEL: GitDistance = { kind: 'known', ahead: 0, behind: 0 };

type EntryParams = {
  readonly mainDistance: GitDistance;
  readonly upstreamDistance: GitDistance;
  readonly changedFiles?: number | null;
};

const entryOf = ({
  mainDistance,
  upstreamDistance,
  changedFiles = null,
}: EntryParams): BranchEntry => {
  const row = aMountRow({
    key: 'ledger',
    projectName: 'ledger-core',
    branch: 'ak/ledger-export',
    request: null,
  });
  const facts = branchFactsOf({
    rows: [row],
    fetchedAtByMountId: new Map(),
    behindByMountId: new Map(),
    liveCountByMountId: new Map(),
    statusByMountId: new Map([
      [
        row.mountId,
        {
          ahead: distanceAhead({ distance: mainDistance }),
          push: branchPushStateOf({ status: { mainDistance, upstreamDistance } }),
          changedFiles,
          isRebasing: false,
        },
      ],
    ]),
    now: Date.UTC(2027, 0, 2, 10, 0, 0),
  });
  const [entry] = branchEntriesOf({ facts, detailByMountId: new Map() }).live;
  if (entry === undefined) {
    throw new Error('One row gives one entry.');
  }
  return entry;
};

describe('a git status that came back with its counts missing', () => {
  it.each([STATUS_FAILED, COMPARE_FAILED])(
    'reads as failed, never as Nothing committed',
    (upstreamDistance) => {
      const entry = entryOf({ mainDistance: NO_BASE, upstreamDistance });

      expect(entry.story.state).toBe('unread');
      expect(entry.story.word).toBe('');
      expect(branchReadOf({ entry })).toBe('failed');
    },
  );

  it('says Not pushed, with no count, when only the base could not be compared', () => {
    const { story } = entryOf({ mainDistance: NO_BASE, upstreamDistance: NEVER_PUSHED });

    expect(story.word).toBe('Not pushed');
    expect(story.blocker).toBe('');
  });

  it('never counts pushed commits it did not read', () => {
    expect(entryOf({ mainDistance: NO_BASE, upstreamDistance: LEVEL }).story.blocker).toBe('');
    expect(
      entryOf({
        mainDistance: { kind: 'known', ahead: 2, behind: 0 },
        upstreamDistance: COMPARE_FAILED,
      }).story.blocker,
    ).toBe('');
  });

  it('still says Nothing committed when git counted zero commits', () => {
    const entry = entryOf({
      mainDistance: LEVEL,
      upstreamDistance: NEVER_PUSHED,
      changedFiles: 4,
    });

    expect(entry.story.word).toBe('Nothing committed');
    expect(entry.story.blocker).toBe('4 files changed');
    expect(branchReadOf({ entry })).toBe('read');
  });
});
