// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { folderPlaceIdOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProjectId,
  type ProviderRunId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { aDelegation, FIXTURE_ROOT, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { AgentRow } from './AgentRow';
import { delegationCardOf } from './delegationCardOf';

let useAppStore: StoryStore;

const CHILD = brandId<AgentId>({ value: 'agent-impl' });
const STARTED = brandId<IsoDateTime>({ value: '2026-10-29T09:00:00.000Z' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessionPhaseRuns: {
      [FIXTURE_SESSION]: [
        anAgent({
          id: CHILD,
          sessionId: FIXTURE_SESSION,
          name: 'Post one credit per retry',
          status: 'running',
          kind: 'implementer',
        }),
      ],
    },
    agentTurnState: {
      [CHILD]: {
        kind: 'running',
        runId: brandId<ProviderRunId>({ value: 'run-impl' }),
        startedAt: STARTED,
      },
    },
  });
});

afterEach(cleanup);

type ShowParams = {
  readonly onOpen?: (agentId: AgentId) => void;
  readonly delegation?: AutoDelegation;
  readonly isAskOwner?: boolean;
};

const show = ({
  onOpen = vi.fn(),
  delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
  isAskOwner = false,
}: ShowParams = {}) => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <AgentRow
          sessionId={FIXTURE_SESSION}
          rootAgentId={FIXTURE_ROOT}
          delegation={delegation}
          card={delegationCardOf({
            isReplaced: false,
            isLeadActive: false,
            delegation,
            childAgent: null,
          })}
          name="Post one credit per retry"
          revision={null}
          isNotOk={false}
          waitText="Waiting"
          estimateKey={null}
          artifacts={[]}
          isAskOwner={isAskOwner}
          onOpen={onOpen}
          onOpenArtifact={vi.fn()}
        />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  return screen.getByRole('button', { name: /^Open Post one credit per retry/ });
};

describe('the row of an agent that changed files in a folder', () => {
  it('says how many files, opens Changes and leaves the agent closed', () => {
    const navigate = vi.fn();
    const onOpen = vi.fn();
    act(() => {
      useAppStore.setState({ navigate });
    });
    show({
      onOpen,
      delegation: {
        ...aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
          result: {
            outcome: 'completed',
            verified: {
              changedFiles: [{ path: 'src/booking.ts', ownership: 'attempt', runId: 'run-1' }],
              changedTotals: { files: 3, added: 40, removed: 2 },
            },
          },
        }),
        target: {
          mountId: folderPlaceIdOf({
            projectId: brandId<ProjectId>({ value: 'project-harborline' }),
          }),
          mountName: 'harborline',
          worktreePath: '/work/harborline',
          branch: '',
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open 3 files changed' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.queryByText(/pushed/i)).toBeNull();
  });
});

describe('the row of an agent that ended with a request open', () => {
  it('says that it waits for you, not that the Lead is on it', () => {
    const runId = brandId<ProviderRunId>({ value: 'run-impl' });
    act(() => {
      useAppStore.setState({
        agentTurnState: { [CHILD]: { kind: 'blocked', runId, blockedAt: STARTED } },
        transcripts: {
          [CHILD]: [
            {
              kind: 'permission_request',
              runId,
              toolUseId: 'tool-check',
              toolName: 'Bash',
              input: { command: 'node scripts/check-entries.mjs' },
              at: STARTED,
            },
          ],
        },
      });
    });

    show({
      isAskOwner: true,
      delegation: {
        ...aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'failed',
        }),
        reason: 'no_closing_envelope',
      },
    });

    screen.getByText('Waits for your answer');
    expect(screen.queryByText(/The Lead is on it/)).toBeNull();
    expect(screen.queryByText(/without saying whether/)).toBeNull();
  });
});

describe('the one home of Open and Stop on an agent row', () => {
  it('is one Open button for the child, with no Transcript link, no Changes link and no Stop', () => {
    show();

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Transcript' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Changes' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Stop / })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /^Open / }).getAttribute('aria-label')).toContain(
      'Running',
    );
  });

  it('opens the child by a click on the card', () => {
    const onOpen = vi.fn();
    const card = show({ onOpen });

    fireEvent.click(card);

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(CHILD);
  });

  it('opens the child by Enter on the focused card, the one focus target', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    const card = show({ onOpen });

    await user.tab();

    expect(document.activeElement).toBe(card);
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(CHILD);
  });

  it('keeps Stop in the right click menu and stops that child by its own id', async () => {
    const cancelCurrentTurn = vi.fn(async () => undefined);
    useAppStore.setState({ cancelCurrentTurn });
    const card = show();

    fireEvent.contextMenu(card);
    const stop = await screen.findByRole('menuitem', { name: 'Stop' });
    await act(async () => {
      fireEvent.click(stop);
    });

    await waitFor(() =>
      expect(cancelCurrentTurn).toHaveBeenCalledWith(FIXTURE_SESSION, CHILD, 'user'),
    );
  });
});
