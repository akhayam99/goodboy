// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type { IsoDateTime, MountId, Session, SessionId, WorkspaceId } from '@goodboy/types';

vi.mock('./BoardTile', () => ({ BoardTile: () => null }));
vi.mock('./BoardMergeInOrder', () => ({ BoardMergeInOrder: () => null }));
vi.mock('./BoardRemoveButton', () => ({
  BoardRemoveButton: () => <button type="button">Delete folders and branches</button>,
}));
vi.mock('./BoardProjectHead', () => ({
  BoardProjectHead: ({ door }: { readonly door: ReactNode }) => <div>{door}</div>,
}));

import { BoardContext, type BoardContextValue } from './BoardContext';
import { ProjectBlock } from './ProjectBlock';

afterEach(cleanup);

const DATE = brandId<IsoDateTime>({ value: '2026-08-04T00:00:00.000Z' });

const session: Session = {
  id: brandId<SessionId>({ value: 'session-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-1' }),
  goal: 'Ship the ledger export',
  state: { kind: 'idle', lastActivityAt: DATE },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
  permissionMode: 'bypassPermissions',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: false,
  createdAt: DATE,
  updatedAt: DATE,
};

type TargetsParams = {
  readonly branches: ReadonlyArray<string>;
};

const contextOf = ({ branches }: TargetsParams): BoardContextValue => ({
  session,
  now: 0,
  rowById: new Map(),
  entryByRowId: new Map(),
  runningByRowId: new Map(),
  settledAtByMountId: new Map(),
  newRowIds: new Set(),
  diffStatByPath: new Map(),
  cardsByRowId: new Map(),
  mergeCard: null,
  actionsFor: () => ({
    main: null,
    second: null,
    failure: null,
    isBusy: false,
    agentKind: null,
    menu: null,
    foldedTarget: null,
  }),
  removal: {
    targets: branches.map((branch) => ({
      requestId: `request-${branch}`,
      sessionId: session.id,
      mountId: brandId<MountId>({ value: `mount-${branch}` }),
      projectId: null,
      reason: 'merge_cleanup',
      repoRoot: '/tmp/ledger-core',
      worktreePath: `/tmp/ledger-core/.goodboy/worktrees/${branch}`,
      branch,
      sizeBytes: null,
      request: null,
      createdAt: DATE,
    })),
    isBusy: false,
    sizeLabel: null,
    run: async () => undefined,
  },
  shownAskIds: new Set(),
  permissionMount: null,
});

const renderBlock = ({ branches }: TargetsParams) =>
  render(
    <BoardContext.Provider value={contextOf({ branches })}>
      <ProjectBlock
        block={{
          id: 'project-ledger',
          projectId: null,
          projectName: 'ledger-core',
          rowIds: [],
          hiddenCount: 0,
          isFoldable: false,
        }}
        hasMergeDoor={false}
        hasRemoveDoor
        onToggleFold={() => undefined}
      />
    </BoardContext.Provider>,
  );

describe('the delete door in a project head', () => {
  it('is absent when one branch is left to delete, since its row already has the button', () => {
    renderBlock({ branches: ['hl/ledger-export'] });

    expect(screen.queryByRole('button', { name: 'Delete folders and branches' })).toBeNull();
  });

  it('is offered once two branches can go together', () => {
    renderBlock({ branches: ['hl/ledger-export', 'hl/notify-relay'] });

    screen.getByRole('button', { name: 'Delete folders and branches' });
  });
});
