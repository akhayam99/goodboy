// @vitest-environment happy-dom

import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type ReportArtifact,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  assistantTurnStream,
  buildStoryAgent,
  buildStoryReportArtifact,
  buildStorySession,
  buildStoryWorkspace,
  connectedAnthropicState,
  resetStorySpies,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  type StoryStore,
} from '../../../../store/storyHarness';

type ArtifactStore = {
  rows: Array<ReportArtifact>;
  restored: Array<number>;
};

const artifactStore: ArtifactStore = vi.hoisted(() => ({ rows: [], restored: [] }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/workflows/workflows', async () =>
  (await import('../../../../store/storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../../../features/plans/plans', async () =>
  (await import('../../../../store/storyHarness')).plansModuleMock(),
);
vi.mock('../../../../features/artifacts/artifacts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../features/artifacts/artifacts')>();
  return {
    ...actual,
    listArtifactsForSession: vi.fn(async () => artifactStore.rows),
    restoreArtifactToRevision: vi.fn(async ({ revision }: { revision: number }) => {
      artifactStore.restored.push(revision);
      return { kind: 'restored' };
    }),
  };
});

const NOW = brandId<IsoDateTime>({ value: '2026-09-27T00:00:00.000Z' });
const SESSION_ID = brandId<SessionId>({ value: 'session-report' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-report' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-report' });

const REPORT = buildStoryReportArtifact({ sessionId: SESSION_ID, agentId: AGENT_ID });

const REWRITTEN = 'The shorter report is in the new version.';

import { ReportRegenerateBar } from '.';

let useAppStore: StoryStore;
let row: Agent;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(cleanup);

type ReplyParams = {
  readonly isLanding: boolean;
};

const replyWith = ({ isLanding }: ReplyParams): void => {
  storySpies.runTurn.mockImplementation(() => {
    if (isLanding) {
      artifactStore.rows = [{ ...REPORT, revision: 2, sourceText: 'Settle ran clean.' }];
    }
    return assistantTurnStream('The shorter report is in the new version.')();
  });
};

const Bar = () => {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <>
      <div ref={setSlot} data-testid="head-slot" />
      <ReportRegenerateBar sessionId={SESSION_ID} artifact={REPORT} headSlot={slot} />
    </>
  );
};

const submit = async ({ chip }: { readonly chip: string | null }) => {
  fireEvent.click(screen.getByRole('button', { name: 'Write again' }));
  const dialog = await screen.findByRole('dialog');
  if (chip !== null) {
    fireEvent.click(within(dialog).getByRole('button', { name: chip }));
  }
  fireEvent.click(within(dialog).getByRole('button', { name: 'Write again' }));
};

describe('the regenerate bar of a report', () => {
  it('draws its buttons in the head slot it is given and nowhere else', async () => {
    replyWith({ isLanding: false });
    const { container } = render(<Bar />);

    const button = await screen.findByRole('button', { name: 'Write again' });
    expect(screen.getByTestId('head-slot').contains(button)).toBe(true);
    expect(container.querySelectorAll('[data-testid="report-regenerate"]')).toHaveLength(1);
  });

  it('draws nothing until the head offers a slot', () => {
    render(<ReportRegenerateBar sessionId={SESSION_ID} artifact={REPORT} headSlot={null} />);

    expect(screen.queryByRole('button', { name: 'Write again' })).toBeNull();
  });

  beforeEach(() => {
    resetStorySpies();
    artifactStore.rows = [REPORT];
    artifactStore.restored = [];
    row = buildStoryAgent({ id: AGENT_ID, sessionId: SESSION_ID, name: 'weekly', kind: 'report' });
    storySpies.invokeAgentList.mockImplementation(async () => [row]);
    useAppStore.setState({
      sessions: [
        buildStorySession({
          id: SESSION_ID,
          workspaceId: WORKSPACE_ID,
          goal: 'weekly report',
          state: { kind: 'idle', lastActivityAt: NOW },
        }),
      ],
      projects: [],
      sessionPhaseRuns: { [SESSION_ID]: [row] },
      sessionArtifacts: { [SESSION_ID]: [] },
      transcripts: {},
      selectedAgentId: { [SESSION_ID]: AGENT_ID },
      agentKindOverride: { [AGENT_ID]: 'report' },
      notifications: [],
      notificationCounts: [],
      workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'ws', slug: 'ws' })],
      ...connectedAnthropicState(),
    });
  });

  it('sends the chip as the hint, then Undo restores the version before', async () => {
    replyWith({ isLanding: true });
    render(<Bar />);

    await submit({ chip: 'For a non developer' });

    await screen.findByRole('button', { name: 'Undo' });
    expect(JSON.stringify(storySpies.runTurn.mock.calls[0] ?? [])).toContain('For a non developer');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(artifactStore.restored).toEqual([1]));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
  });

  it('shows the error and Retry report, keeps the report, and the retry sends the same hint', async () => {
    replyWith({ isLanding: false });
    render(<Bar />);

    await submit({ chip: 'Shorter' });

    await screen.findByText('The agent did not send a new report.');
    expect(artifactStore.rows[0]?.['revision']).toBe(1);
    replyWith({ isLanding: true });
    fireEvent.click(screen.getByRole('button', { name: 'Retry report' }));

    await screen.findByRole('button', { name: 'Undo' });
    expect(JSON.stringify(storySpies.runTurn.mock.calls[1] ?? [])).toContain('Shorter');
    expect(screen.queryByText('The agent did not send a new report.')).toBeNull();
  });
});
