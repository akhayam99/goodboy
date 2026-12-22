// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountBranchObservation,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionMountView,
} from '@goodboy/types';
import type { SessionProjectMount } from '@goodboy/types';
import {
  isMountBranchBlocked,
  selectActiveMount,
  selectActiveMountId,
  selectAlsoOnBranchProjectIds,
  selectAlsoOnBranchSessionIds,
  resolveMountBaseBranch,
  selectMountBaseBranch,
  selectMountById,
  selectMountForPath,
  selectUnambiguousProjectMount,
  selectWritableMountPath,
  selectWritableMounts,
} from './selectors';

const TIMESTAMP = '2026-01-01T00:00:00.000Z' as IsoDateTime;

const SESSION_ID = 'session-1' as SessionId;
const PROJECT_ID = 'project-1' as ProjectId;
const ATTACHED = 'mount-attached' as MountId;
const HISTORICAL = 'mount-historical' as MountId;

const view = ({
  id,
  worktreePath,
  isAttached,
  diskState,
}: {
  id: MountId;
  worktreePath: string | null;
  isAttached: boolean;
  diskState: SessionMountView['diskState'];
}): SessionMountView => ({
  id,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  worktreePath,
  lastWorktreePath: worktreePath ?? '/repos/goodboy/wt/gone',
  branch: 'ak/first',
  baseBranch: 'main',
  parallelIndex: 1,
  mountName: 'goodboy',
  repoSlug: null,
  isAttached,
  diskState,
  revision: 0,
  repoRoot: '/repos/goodboy',
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
});

const makeState = (observations: ReadonlyArray<MountBranchObservation> = []) => ({
  sessionProjectMounts: {},
  mountBranchObservations: { [SESSION_ID]: observations },
  sessionMounts: {
    [SESSION_ID]: [
      view({
        id: ATTACHED,
        worktreePath: '/repos/goodboy/wt/first',
        isAttached: true,
        diskState: 'present',
      }),
      view({ id: HISTORICAL, worktreePath: null, isAttached: false, diskState: 'removed' }),
    ],
  },
});

describe('project mount selectors', () => {
  it('hands execution consumers only the attached mounts that still have a path', () => {
    const mounts = selectWritableMounts({ state: makeState(), sessionId: SESSION_ID });

    expect(mounts).toEqual([
      expect.objectContaining({ mountId: ATTACHED, worktreePath: '/repos/goodboy/wt/first' }),
    ]);
  });

  it('withholds the path of a mount whose head drifted', () => {
    const state = makeState([
      {
        mountId: ATTACHED,
        sessionId: SESSION_ID,
        state: 'mismatch',
        recordedBranch: 'ak/first',
        observedBranch: 'ak/other',
        revision: 0,
        observedAt: TIMESTAMP,
      },
    ]);

    expect(isMountBranchBlocked({ state, sessionId: SESSION_ID, mountId: ATTACHED })).toBe(true);
    expect(selectWritableMountPath({ state, sessionId: SESSION_ID, mountId: ATTACHED })).toBeNull();
  });

  it('gives the path back once the observation matches again', () => {
    const state = makeState();

    expect(selectWritableMountPath({ state, sessionId: SESSION_ID, mountId: ATTACHED })).toBe(
      '/repos/goodboy/wt/first',
    );
    expect(
      selectWritableMountPath({ state, sessionId: SESSION_ID, mountId: HISTORICAL }),
    ).toBeNull();
  });
});

const SECOND = 'mount-second' as MountId;

const sessionRow = ({ activeMountId }: { activeMountId?: MountId }) =>
  ({
    id: SESSION_ID,
    activeProjectId: PROJECT_ID,
    ...(activeMountId === undefined ? {} : { activeMountId }),
  }) as never;

const twoMountState = ({ selected, stored }: { selected?: MountId | null; stored?: MountId }) => ({
  sessionProjectMounts: {},
  mountBranchObservations: {},
  sessions: [sessionRow({ ...(stored === undefined ? {} : { activeMountId: stored }) })],
  sessionActiveProject: {},
  sessionActiveMount: selected === undefined ? {} : { [SESSION_ID]: selected },
  sessionMounts: {
    [SESSION_ID]: [
      view({
        id: ATTACHED,
        worktreePath: '/repos/goodboy/wt/first',
        isAttached: true,
        diskState: 'present',
      }),
      {
        ...view({
          id: SECOND,
          worktreePath: '/repos/goodboy/wt/second',
          isAttached: true,
          diskState: 'present',
        }),
        branch: 'ak/second',
      },
    ],
  },
});

describe('routing two mounts of one project', () => {
  it('follows the persisted selection rather than the first mount', () => {
    const state = twoMountState({ selected: SECOND });

    expect(selectActiveMountId({ state, sessionId: SESSION_ID })).toBe(SECOND);
    expect(selectActiveMount({ state, sessionId: SESSION_ID })?.worktreePath).toBe(
      '/repos/goodboy/wt/second',
    );
  });

  it('falls back to the session row selection when the store has none', () => {
    const state = twoMountState({ stored: SECOND });

    expect(selectActiveMountId({ state, sessionId: SESSION_ID })).toBe(SECOND);
  });

  it('leaves the destination unselected when the session never chose between siblings', () => {
    const state = twoMountState({});

    expect(selectActiveMountId({ state, sessionId: SESSION_ID })).toBeNull();
    expect(selectActiveMount({ state, sessionId: SESSION_ID })).toBeNull();
  });

  it('recovers the only sibling left when the selection names a removed mount', () => {
    const state = {
      ...twoMountState({ selected: HISTORICAL }),
      sessionMounts: {
        [SESSION_ID]: [
          view({ id: HISTORICAL, worktreePath: null, isAttached: false, diskState: 'removed' }),
          view({
            id: ATTACHED,
            worktreePath: '/repos/goodboy/wt/first',
            isAttached: true,
            diskState: 'present',
          }),
        ],
      },
    };

    expect(selectActiveMountId({ state, sessionId: SESSION_ID })).toBe(ATTACHED);
    expect(selectMountById({ state, sessionId: SESSION_ID, mountId: HISTORICAL })).toBeNull();
  });

  it('refuses to guess a mount when the project owns several and none is active', () => {
    const state = twoMountState({ selected: null });

    expect(
      selectUnambiguousProjectMount({ state, sessionId: SESSION_ID, projectId: PROJECT_ID }),
    ).toBeNull();
  });

  it('resolves the project mount once the selection names one of them', () => {
    const state = twoMountState({ selected: SECOND });

    expect(
      selectUnambiguousProjectMount({ state, sessionId: SESSION_ID, projectId: PROJECT_ID })
        ?.mountId,
    ).toBe(SECOND);
  });

  it('finds the mount that owns a working directory', () => {
    const state = twoMountState({ selected: ATTACHED });

    expect(
      selectMountForPath({ state, sessionId: SESSION_ID, path: '/repos/goodboy/wt/second' })
        ?.mountId,
    ).toBe(SECOND);
    expect(selectMountForPath({ state, sessionId: SESSION_ID, path: '/elsewhere' })).toBeNull();
  });
});

describe('selectAlsoOnBranchSessionIds', () => {
  const OTHER_SESSION_ID = 'session-2' as SessionId;

  const projectMount = ({
    sessionId,
    branch,
  }: {
    readonly sessionId: SessionId;
    readonly branch: string;
  }): SessionProjectMount => ({
    mountId: 'mount-1' as MountId,
    sessionId,
    projectId: PROJECT_ID,
    mountName: 'goodboy',
    worktreePath: '/repos/goodboy/wt/first',
    lastWorktreePath: null,
    repoRoot: '/repos/goodboy',
    branch,
    baseBranch: 'main',
    parallelIndex: 1,
    isAttached: true,
    diskState: 'present',
    revision: 0,
  });

  const TARGETS = [{ projectId: PROJECT_ID, branch: 'ak/shared' }];

  it('finds another session mounted on the same project and branch', () => {
    const state = {
      sessionMounts: {},
      sessionProjectMounts: {
        [SESSION_ID]: [projectMount({ sessionId: SESSION_ID, branch: 'ak/shared' })],
        [OTHER_SESSION_ID]: [projectMount({ sessionId: OTHER_SESSION_ID, branch: 'ak/shared' })],
      },
    };

    expect(
      selectAlsoOnBranchSessionIds({ state, sessionId: SESSION_ID, targets: TARGETS }),
    ).toEqual([OTHER_SESSION_ID]);
  });

  it('never reports the session itself as also on the branch', () => {
    const state = {
      sessionMounts: {},
      sessionProjectMounts: {
        [SESSION_ID]: [projectMount({ sessionId: SESSION_ID, branch: 'ak/shared' })],
      },
    };

    expect(
      selectAlsoOnBranchSessionIds({ state, sessionId: SESSION_ID, targets: TARGETS }),
    ).toEqual([]);
  });

  it('ignores another session on a different branch of the same project', () => {
    const state = {
      sessionMounts: {},
      sessionProjectMounts: {
        [SESSION_ID]: [projectMount({ sessionId: SESSION_ID, branch: 'ak/shared' })],
        [OTHER_SESSION_ID]: [projectMount({ sessionId: OTHER_SESSION_ID, branch: 'ak/other' })],
      },
    };

    expect(
      selectAlsoOnBranchSessionIds({ state, sessionId: SESSION_ID, targets: TARGETS }),
    ).toEqual([]);
  });

  it('lists one session once when it shares two projects, and names both projects', () => {
    const SECOND_PROJECT_ID = brandId<ProjectId>({ value: 'project-2' });
    const second = (sessionId: SessionId): SessionProjectMount => ({
      ...projectMount({ sessionId, branch: 'ak/shared' }),
      mountId: brandId<MountId>({ value: 'mount-2' }),
      projectId: SECOND_PROJECT_ID,
    });
    const targets = [...TARGETS, { projectId: SECOND_PROJECT_ID, branch: 'ak/shared' }];
    const state = {
      sessionMounts: {},
      sessionProjectMounts: {
        [SESSION_ID]: [
          projectMount({ sessionId: SESSION_ID, branch: 'ak/shared' }),
          second(SESSION_ID),
        ],
        [OTHER_SESSION_ID]: [
          projectMount({ sessionId: OTHER_SESSION_ID, branch: 'ak/shared' }),
          second(OTHER_SESSION_ID),
        ],
      },
    };

    expect(selectAlsoOnBranchSessionIds({ state, sessionId: SESSION_ID, targets })).toEqual([
      OTHER_SESSION_ID,
    ]);
    expect(
      selectAlsoOnBranchProjectIds({ state, otherSessionId: OTHER_SESSION_ID, targets }),
    ).toEqual([PROJECT_ID, SECOND_PROJECT_ID]);
  });
});

describe('mount base branch', () => {
  const PROJECT = (baseBranch: string | null) => [
    { id: PROJECT_ID, baseBranch } as never as import('@goodboy/types').Project,
  ];

  const stateWith = ({
    mountBase,
    projectBase,
  }: {
    readonly mountBase: string | null;
    readonly projectBase: string | null;
  }) => ({
    ...makeState(),
    projects: PROJECT(projectBase),
    sessionMounts: {
      [SESSION_ID]: [
        {
          ...view({
            id: ATTACHED,
            worktreePath: '/repos/goodboy/wt/first',
            isAttached: true,
            diskState: 'present',
          }),
          baseBranch: mountBase,
        },
      ],
    },
  });

  it('prefers the base recorded on the mount over the project base', () => {
    const state = stateWith({ mountBase: 'release/9', projectBase: 'develop' });

    expect(
      selectMountBaseBranch({ state, sessionId: SESSION_ID, path: '/repos/goodboy/wt/first' }),
    ).toBe('release/9');
  });

  it('falls back to the project base the user picked', () => {
    const state = stateWith({ mountBase: null, projectBase: 'develop' });

    expect(
      selectMountBaseBranch({ state, sessionId: SESSION_ID, path: '/repos/goodboy/wt/first' }),
    ).toBe('develop');
  });

  it('answers null when nobody picked a base so the backend keeps its own default', () => {
    const state = stateWith({ mountBase: null, projectBase: null });

    expect(
      selectMountBaseBranch({ state, sessionId: SESSION_ID, path: '/repos/goodboy/wt/first' }),
    ).toBeNull();
    expect(selectMountBaseBranch({ state, sessionId: SESSION_ID, path: '/elsewhere' })).toBeNull();
    expect(selectMountBaseBranch({ state, sessionId: SESSION_ID, path: null })).toBeNull();
    expect(resolveMountBaseBranch({ mount: null, projects: PROJECT('develop') })).toBeNull();
  });
});
