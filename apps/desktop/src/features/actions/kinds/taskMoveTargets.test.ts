import { describe, expect, it } from 'vitest';
import type { MountId, SessionExternalTask, SessionProjectMount } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { aProject, aSession, TEST_NOW } from '@goodboy/types/testing';
import { taskMoveTargets } from './taskMoveTargets';

const LEDGER = aProject({ name: 'ledger-core' }).id;
const NOTIFY = aProject({ name: 'notify-relay' }).id;
const NAMES = { [LEDGER]: 'ledger-core', [NOTIFY]: 'notify-relay' };
const BRANCH = 'hl/fix-duplicate-credit';

type MountParams = Pick<SessionProjectMount, 'projectId' | 'isAttached'>;

const mountAt = ({ projectId, isAttached }: MountParams): SessionProjectMount => ({
  mountId: brandId<MountId>({ value: `mount-${projectId}` }),
  sessionId: aSession().id,
  projectId,
  mountName: projectId,
  worktreePath: `/work/${projectId}`,
  lastWorktreePath: null,
  branch: BRANCH,
  repoRoot: `/repo/${projectId}`,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached,
  diskState: 'present',
  revision: 1,
});

const OLD_ROW: SessionExternalTask = {
  sessionId: aSession().id,
  provider: 'linear',
  externalId: 'lin-412',
  identifier: 'HBL-412',
  title: 'Duplicate credit on webhook redelivery',
  url: '',
  createdAt: TEST_NOW,
  scope: 'branch',
  branch: BRANCH,
};

const labelsOf = (mounts: ReadonlyArray<SessionProjectMount>) =>
  taskMoveTargets({ rows: [OLD_ROW], mounts, projectNames: NAMES, branch: BRANCH }).map(
    (choice) => choice.label,
  );

describe('where an older link with no project can move', () => {
  it('never names a project by the branch name when two have it', () => {
    const mounts = [
      mountAt({ projectId: LEDGER, isAttached: false }),
      mountAt({ projectId: NOTIFY, isAttached: true }),
    ];

    expect(labelsOf(mounts)).toEqual(['This session', `notify-relay \u00b7 ${BRANCH}`]);
  });

  it('names the project when only one has the branch', () => {
    expect(labelsOf([mountAt({ projectId: LEDGER, isAttached: false })])).toEqual([
      'This session',
      `ledger-core \u00b7 ${BRANCH}`,
    ]);
  });
});
