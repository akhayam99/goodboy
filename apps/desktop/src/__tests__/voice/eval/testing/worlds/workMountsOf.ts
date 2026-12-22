import { brandId, type MountId, type Project, type SessionProjectMount } from '@goodboy/types';
import type { WorldParams } from './caseWorld';

type Params = {
  readonly fx: WorldParams['fx'];
};

type MountParams = {
  readonly id: string;
  readonly sessionId: SessionProjectMount['sessionId'];
  readonly project: Project;
  readonly branch: string;
  readonly parallelIndex: number;
};

const mountOf = ({
  id,
  sessionId,
  project,
  branch,
  parallelIndex,
}: MountParams): SessionProjectMount => {
  const worktreePath = `/w/${project.name}/${branch.replace('/', '-')}`;
  return {
    mountId: brandId<MountId>({ value: id }),
    sessionId,
    projectId: project.id,
    mountName: project.name,
    worktreePath,
    lastWorktreePath: null,
    repoRoot: project.rootPath,
    branch,
    baseBranch: 'main',
    parallelIndex,
    isAttached: true,
    diskState: 'present',
    revision: 1,
  };
};

export const workMountsOf = ({
  fx,
}: Params): Readonly<Record<string, ReadonlyArray<SessionProjectMount>>> => ({
  [fx.s1.id]: [
    mountOf({
      id: 'mount-s1',
      sessionId: fx.s1.id,
      project: fx.ledger,
      branch: 'nw/fix-settlement-rounding',
      parallelIndex: 0,
    }),
  ],
  [fx.s2.id]: [
    mountOf({
      id: 'mount-s2',
      sessionId: fx.s2.id,
      project: fx.payments,
      branch: 'nw/webhook-retry',
      parallelIndex: 0,
    }),
    mountOf({
      id: 'mount-s2-batch',
      sessionId: fx.s2.id,
      project: fx.notify,
      branch: 'nw/batch-retries',
      parallelIndex: 1,
    }),
  ],
});
