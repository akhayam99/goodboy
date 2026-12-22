import { brandId, type MountId, type SessionMountView } from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import { REMOTE_HOST_KINDS } from '../../../../../features/worktree/remoteHostKinds';
import {
  ensure,
  resetWorktreeStatusCache,
  worktreeStatusKey,
} from '../../../../../store/runtime/worktreeStatuses/cache';
import { toProjectMounts } from '../../../../../store/slices/project-mounts/mountViews';
import type { evalFixture } from '../evalWorld';
import type { CaseWorld } from './caseWorld';
import { mountGithubFor } from './mountGithubFor';
import type { MountSpec } from './mountSpec';
import { mountStatusFor } from './mountStatusFor';

type Params = {
  readonly fx: ReturnType<typeof evalFixture>;
  readonly specs: ReadonlyArray<MountSpec>;
  readonly extra?: CaseWorld['state'];
  readonly invoke?: CaseWorld['invoke'];
  readonly after?: () => Promise<void>;
};

type SpecParams = {
  readonly spec: MountSpec;
};

type ArgParams = {
  readonly worktreePath?: string;
};

const viewOf = ({ spec }: SpecParams): SessionMountView => ({
  id: brandId<MountId>({ value: spec.id }),
  sessionId: spec.session.id,
  projectId: spec.project.id,
  worktreePath: spec.isDetached === true ? null : spec.path,
  lastWorktreePath: spec.isDetached === true ? spec.path : null,
  branch: spec.branch,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: spec.project.name,
  repoSlug: `northwind/${spec.project.name}`,
  isAttached: spec.isDetached !== true,
  diskState: 'present',
  revision: 1,
  repoRoot: spec.project.rootPath,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
});

export const mountWorldOf = ({ fx, specs, extra = {}, invoke = {}, after }: Params): CaseWorld => {
  const sessionIds = [...new Set(specs.map((spec) => spec.session.id))];
  const viewsBy = Object.fromEntries(
    sessionIds.map((sessionId) => [
      sessionId,
      specs.filter((spec) => spec.session.id === sessionId).map((spec) => viewOf({ spec })),
    ]),
  );
  const mountsBy = Object.fromEntries(
    Object.entries(viewsBy).map(([sessionId, views]) => [sessionId, toProjectMounts(views)]),
  );
  const requests = specs.filter((spec) => spec.request !== undefined);
  return {
    state: {
      sessionMounts: viewsBy,
      sessionProjectMounts: mountsBy,
      sessionWorktrees: Object.fromEntries(
        Object.entries(mountsBy).map(([sessionId, mounts]) => [
          sessionId,
          mounts.map((mount) => mount.worktreePath),
        ]),
      ),
      sessionActiveMount: Object.fromEntries(
        sessionIds.map((sessionId) => [sessionId, viewsBy[sessionId]?.[0]?.id ?? null]),
      ),
      mountGithub: Object.fromEntries(requests.map((spec) => [spec.id, mountGithubFor({ spec })])),
      sessionGithub: Object.fromEntries(
        requests.map((spec) => [spec.session.id, mountGithubFor({ spec })]),
      ),
      mountBranchGone: {},
      projects: fx.state.projects ?? [],
      ...extra,
    },
    invoke: {
      worktree_status: ({ worktreePath }: ArgParams = {}) => {
        const spec = specs.find((candidate) => candidate.path === worktreePath);
        return spec === undefined ? null : mountStatusFor({ spec });
      },
      worktree_remote_url: () => 'git@github.com:northwind/payments-api.git',
      overlap_read: () => [],
      ...invoke,
    },
    warm: async () => {
      resetWorktreeStatusCache();
      for (const spec of specs) {
        REMOTE_HOST_KINDS.set(spec.project.rootPath, 'github');
      }
      await Promise.all(
        specs
          .filter((spec) => spec.isDetached !== true)
          .map((spec) =>
            ensure({
              key: worktreeStatusKey({ worktreePath: spec.path, baseBranch: 'main' }),
              worktreePath: spec.path,
              baseBranch: 'main',
              maxAgeMs: 0,
            }),
          ),
      );
      await after?.();
    },
  };
};
