// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({}),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Markdown } from '@goodboy/ui';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { MarkdownReferenceProvider } from '../MarkdownReferenceProvider';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });
const SCOUT = brandId<AgentId>({ value: 'agent-scout' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [aSession({ id: SESSION, workspaceId: WORKSPACE })],
    sessionPhaseRuns: { [SESSION]: [anAgent({ id: SCOUT, sessionId: SESSION, name: 'Scout' })] },
    sessionProjectMounts: {
      [SESSION]: [
        {
          mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
          sessionId: SESSION,
          projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
          worktreePath: '/work/ledger-core',
          lastWorktreePath: null,
          branch: 'ak/retry',
          baseBranch: 'main',
          parallelIndex: 0,
          mountName: 'ledger-core',
          repoRoot: '/work/ledger-core',
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
  });
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION }) });
});

afterEach(cleanup);

const renderAnswer = (text: string) =>
  render(
    <MarkdownReferenceProvider>
      <Markdown text={text} />
    </MarkdownReferenceProvider>,
  );

describe('a reference chip in a chat answer', () => {
  it('opens the agent transcript in the right drawer', async () => {
    renderAnswer('Ask [[agent:agent-scout|Scout]] about it');

    fireEvent.click(await screen.findByRole('button', { name: 'Open Scout' }));

    const drawer = selectOpenDrawer(useAppStore.getState());
    expect(drawer?.kind).toBe('transcript');
    expect(drawer?.sessionId).toBe(SESSION);
  });

  it('tints the icon and a faint ring by role, and leaves the label neutral', async () => {
    renderAnswer('Ask [[agent:agent-scout|Scout]] about it');

    const chip = await screen.findByTestId('ask-chip');
    expect(chip.matches('[class~="ring-agent-explore/25"][class~="bg-agent-explore/8"]')).toBe(
      true,
    );
    expect(chip.querySelector('[class~="text-agent-explore"]')).not.toBeNull();
    expect(screen.getByText('Scout').closest('[class~="text-agent-explore"]')).toBeNull();
  });

  it('keeps an agent from outside this session grey, with no role tint', async () => {
    renderAnswer('Ask [[agent:agent-gone|Archivist]]');

    const chip = await screen.findByTestId('ask-chip');
    expect(chip.matches('[class*="agent-"]')).toBe(false);
  });

  it('opens the file reader at the cited line', async () => {
    renderAnswer('See [[file:src/webhook.ts#88|webhook.ts:88]]');

    fireEvent.click(await screen.findByRole('button', { name: 'Open webhook.ts:88' }));

    const drawer = selectOpenDrawer(useAppStore.getState());
    expect(drawer?.kind).toBe('explore-file');
    expect(drawer?.kind === 'explore-file' ? drawer.payload.line : null).toBe(88);
    expect(drawer?.kind === 'explore-file' ? drawer.payload.entry.relPath : null).toBe(
      'src/webhook.ts',
    );
  });

  it('shows an agent that is not in this session as a quiet chip without a button', async () => {
    renderAnswer('Ask [[agent:agent-gone|Archivist]]');

    expect(await screen.findByTestId('ask-chip')).not.toBeNull();
    expect(screen.queryByText('Archivist')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
