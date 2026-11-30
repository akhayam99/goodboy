// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type PlanId, type ProjectId, type SessionId } from '@goodboy/types';
import { deriveNextSteps } from './deriveNextSteps';

type Signals = Parameters<typeof deriveNextSteps>[0]['signals'];

const deriveFrom = (signals: Signals) => deriveNextSteps({ signals });

const sessionId = brandId<SessionId>({ value: 'session-1' });
const webId = brandId<ProjectId>({ value: 'project-web' });

describe('deriveNextSteps missing folder', () => {
  it('suggests rebase and push only for the mount whose folder is present', () => {
    const presentId = brandId<MountId>({ value: 'mount-present' });
    const removedId = brandId<MountId>({ value: 'mount-removed' });
    const mountOf = ({ id }: { readonly id: MountId }) => ({
      mountId: id,
      projectId: webId,
      projectName: 'web',
      branch: `feature/${id}`,
      worktreePath: `/tmp/${id}`,
      push: { kind: 'ahead' as const, ahead: 2 },
      aheadOfBase: 2,
      isClean: true,
      pr: null,
      fetchedAt: null,
    });
    const suggestions = deriveFrom({
      sessionId,
      workflowRuns: [],
      plans: [],
      consumedPlanIds: new Set<PlanId>(),
      openQuestionCount: 0,
      hasPullRequest: false,
      eligibleThreadCount: 0,
      mountEvents: [],
      goneMountIds: new Set<string>(['mount-removed']),
      mounts: [mountOf({ id: presentId }), mountOf({ id: removedId })],
      projects: [
        {
          id: 'mount:mount-present',
          mountId: presentId,
          projectId: webId,
          projectName: 'web',
          branch: 'feature/mount-present',
          worktreePath: '/tmp/mount-present',
          baseBranch: 'main',
          mainDistance: 4,
        },
        {
          id: 'mount:mount-removed',
          mountId: removedId,
          projectId: webId,
          projectName: 'web',
          branch: 'feature/mount-removed',
          worktreePath: '/tmp/mount-removed',
          baseBranch: 'main',
          mainDistance: 9,
        },
      ],
    });

    const rebase = suggestions.find((suggestion) => suggestion.kind === 'rebase-project');
    expect(rebase?.payload.targets.map((target) => target.mountId)).toEqual(['mount-present']);
    const pushes = suggestions.filter((suggestion) => suggestion.kind === 'push-branch');
    expect(pushes.map((push) => push.payload.mountId)).toEqual(['mount-present']);
  });
});
