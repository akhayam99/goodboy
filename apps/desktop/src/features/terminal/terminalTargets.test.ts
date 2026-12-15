import { describe, expect, it } from 'vitest';
import type { MountId, ProjectId, SessionId, SessionProjectMount } from '@goodboy/types';
import { pickerClusters } from './terminalPickerClusters';
import { terminalTargets } from './terminalTargets';
import { brandedId } from '../../features/history/testing/brandedId';

const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger' });
const OTHER_ID = brandedId<SessionId>({ value: 'session-notify' });

type MountParams = {
  readonly id: string;
  readonly project: string;
  readonly path: string;
  readonly branch: string;
  readonly isAttached?: boolean;
  readonly sessionId?: SessionId;
};

const mountOf = ({
  id,
  sessionId = SESSION_ID,
  project,
  path,
  branch,
  isAttached = true,
}: MountParams): SessionProjectMount => ({
  mountId: brandedId<MountId>({ value: id }),
  sessionId,
  projectId: brandedId<ProjectId>({ value: project }),
  mountName: project,
  worktreePath: path,
  lastWorktreePath: path,
  repoRoot: `/mock/harborline/${project}`,
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached,
  diskState: 'present',
  revision: 1,
});

const PROJECTS = [
  {
    id: brandedId<ProjectId>({ value: 'payments-api' }),
    name: 'payments-api',
    rootPath: '/mock/harborline/payments-api',
  },
  {
    id: brandedId<ProjectId>({ value: 'ledger-core' }),
    name: 'ledger-core',
    rootPath: '/mock/harborline/ledger-core',
  },
];

type ClusterParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
};

const clustersOf = ({ mounts }: ClusterParams) =>
  pickerClusters({
    folder: '/mock/harborline',
    sessions: [
      { id: SESSION_ID, title: 'Ledger rounding' },
      { id: OTHER_ID, title: 'Notify retries' },
    ],
    mountsBySession: {
      [SESSION_ID]: mounts.filter((mount) => mount.sessionId === SESSION_ID),
      [OTHER_ID]: mounts.filter((mount) => mount.sessionId === OTHER_ID),
    },
    projects: PROJECTS,
  });

describe('terminalTargets', () => {
  it('lists the session mounts, then its main checkouts, then the workspace folder', () => {
    const targets = terminalTargets({
      folder: '/mock/harborline',
      sessionId: SESSION_ID,
      clusters: clustersOf({
        mounts: [
          mountOf({
            id: 'm1',
            project: 'payments-api',
            path: '/mock/wt/payments-api',
            branch: 'hl/fix-duplicate-credit',
          }),
          mountOf({
            id: 'm2',
            project: 'ledger-core',
            path: '/mock/wt/ledger-core',
            branch: 'hl/ledger-rounding',
          }),
        ],
      }),
    });

    expect(targets.map((target) => target.label)).toEqual([
      'payments-api · hl/fix-duplicate-credit',
      'ledger-core · hl/ledger-rounding',
      'payments-api · Main checkout',
      'ledger-core · Main checkout',
      'Workspace folder',
    ]);
    expect(targets.at(-2)?.path).toBe('/mock/harborline/ledger-core');
  });

  it('names a lone main checkout without its project', () => {
    const targets = terminalTargets({
      folder: null,
      sessionId: SESSION_ID,
      clusters: clustersOf({
        mounts: [
          mountOf({ id: 'm1', project: 'payments-api', path: '/mock/wt/a', branch: 'hl/x' }),
        ],
      }),
    });

    expect(targets.map((target) => target.label)).toEqual(['payments-api · hl/x', 'Main checkout']);
  });

  it('puts the session in front before the others, each under its own title', () => {
    const targets = terminalTargets({
      folder: '/mock/harborline',
      sessionId: OTHER_ID,
      clusters: clustersOf({
        mounts: [
          mountOf({ id: 'm1', project: 'payments-api', path: '/mock/wt/a', branch: 'hl/a' }),
          mountOf({
            id: 'm2',
            sessionId: OTHER_ID,
            project: 'ledger-core',
            path: '/mock/wt/b',
            branch: 'hl/b',
          }),
        ],
      }),
    });

    expect(targets.slice(0, 2).map((target) => [target.group, target.label])).toEqual([
      ['Notify retries', 'ledger-core · hl/b'],
      ['Ledger rounding', 'payments-api · hl/a'],
    ]);
    const other = targets[1];
    expect(other?.kind === 'session' ? other.sessionId : null).toBe(SESSION_ID);
  });

  it('offers only the workspace folder without a session', () => {
    const targets = terminalTargets({
      folder: '/mock/harborline',
      sessionId: null,
      clusters: [],
    });

    expect(targets.map((target) => target.label)).toEqual(['Workspace folder']);
  });

  it('skips a detached mount', () => {
    const targets = terminalTargets({
      folder: null,
      sessionId: SESSION_ID,
      clusters: clustersOf({
        mounts: [
          mountOf({
            id: 'm1',
            project: 'payments-api',
            path: '/mock/wt/payments-api',
            branch: 'hl/x',
            isAttached: false,
          }),
        ],
      }),
    });

    expect(targets).toEqual([]);
  });
});
