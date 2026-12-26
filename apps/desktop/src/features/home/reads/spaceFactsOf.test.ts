// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import type { WorktreeFolderFacts } from '../../worktree/worktree';
import type { StorageFolder, StorageRoot } from '../../../store/slices/storage/types';
import { spaceFactsOf } from './spaceFactsOf';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-09T10:00:00.000Z');
const HARBORLINE = brandId<WorkspaceId>({ value: 'harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'northwind' });

const facts = (overrides: Partial<WorktreeFolderFacts>): WorktreeFolderFacts => ({
  path: '/repos/ledger-core/.goodboy/worktrees/a',
  exists: true,
  isRegistered: true,
  branch: 'goodboy/a',
  lastCommitAt: NOW - 60 * DAY,
  localOnlyCommits: 0,
  changedFiles: 0,
  changedSample: null,
  ignoredFiles: 0,
  ignoredSample: null,
  reasons: [],
  verdict: 'safe',
  ...overrides,
});

type FolderParams = {
  readonly path: string;
  readonly repoRoot: string;
  readonly origin: StorageFolder['origin'];
  readonly sizeBytes: number | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly facts?: WorktreeFolderFacts | null;
};

const folder = ({
  path,
  repoRoot,
  origin,
  sizeBytes,
  workspaceId = HARBORLINE,
  facts: folderFacts = facts({ path }),
}: FolderParams): StorageFolder => ({
  path,
  repoRoot,
  branch: 'goodboy/a',
  origin,
  why: origin === 'in-use' ? 'active-session' : 'archived-session',
  sessionId: brandId<SessionId>({ value: 'session-a' }),
  sessionGoal: 'Close the ledger month',
  mountId: null,
  revision: 1,
  ledgerId: null,
  workspaceId,
  sessionActivityAt: NOW - 60 * DAY,
  sizeBytes,
  sizedAt: NOW,
  facts: folderFacts,
  keptAt: null,
  keptUntil: null,
});

const ROOTS: ReadonlyArray<StorageRoot> = [
  {
    repoRoot: '/repos/ledger-core',
    projectName: 'ledger-core',
    workspaceId: HARBORLINE,
    workspaceName: 'Harborline',
    isDisconnected: false,
  },
  {
    repoRoot: '/repos/notify-relay',
    projectName: 'notify-relay',
    workspaceId: NORTHWIND,
    workspaceName: 'Northwind',
    isDisconnected: false,
  },
];

const base = { now: NOW, suggestAfterDays: 30, terminals: new Map() };

describe('spaceFactsOf', () => {
  it('sums the workspace folders and splits out what can go and what needs a look', () => {
    const result = spaceFactsOf({
      ...base,
      workspaceId: HARBORLINE,
      roots: ROOTS,
      folders: [
        folder({
          path: '/repos/ledger-core/.goodboy/worktrees/live',
          repoRoot: '/repos/ledger-core',
          origin: 'in-use',
          sizeBytes: 1000,
        }),
        folder({
          path: '/repos/ledger-core/.goodboy/worktrees/old',
          repoRoot: '/repos/ledger-core',
          origin: 'archived',
          sizeBytes: 4000,
        }),
        folder({
          path: '/repos/ledger-core/.goodboy/worktrees/dirty',
          repoRoot: '/repos/ledger-core',
          origin: 'archived',
          sizeBytes: 500,
          facts: facts({ verdict: 'dirty', changedFiles: 2 }),
        }),
        folder({
          path: '/repos/notify-relay/.goodboy/worktrees/other',
          repoRoot: '/repos/notify-relay',
          origin: 'archived',
          sizeBytes: 9000,
          workspaceId: NORTHWIND,
        }),
      ],
    });

    expect(result).toEqual({
      totalBytes: 5500,
      freeableBytes: 4000,
      freeableCount: 1,
      reviewBytes: 500,
      reviewCount: 1,
      unmeasuredCount: 0,
    });
  });

  it('counts a folder not measured yet so the card can show the last known value', () => {
    const result = spaceFactsOf({
      ...base,
      workspaceId: HARBORLINE,
      roots: ROOTS,
      folders: [
        folder({
          path: '/repos/ledger-core/.goodboy/worktrees/new',
          repoRoot: '/repos/ledger-core',
          origin: 'in-use',
          sizeBytes: null,
        }),
      ],
    });

    expect(result.unmeasuredCount).toBe(1);
    expect(result.totalBytes).toBe(0);
  });

  it('is empty for a workspace with no folder', () => {
    expect(
      spaceFactsOf({ ...base, workspaceId: NORTHWIND, roots: ROOTS, folders: [] }).totalBytes,
    ).toBe(0);
  });
});
