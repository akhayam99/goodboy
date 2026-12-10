// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Project } from '@goodboy/types';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryProject,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { McpGroup } from './index';

const workspaceId = nextWorkspaceId();
let useAppStore: StoryStore;

const repo = (overrides: Partial<Project>): Project =>
  buildStoryProject({
    id: nextProjectId(),
    workspaceId,
    name: 'ledger-core',
    rootPath: '/work/ledger-core',
    kind: 'repo',
    ...overrides,
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ projects: [repo({})] });
});

afterEach(cleanup);

describe('McpGroup', () => {
  it('lists the servers of a repo and offers the login command for one that needs it', async () => {
    stubStoryInvoke({
      cursor_mcp_status: {
        servers: [
          { name: 'figma', state: 'requires_authentication', isAuthNeeded: true, canLogin: true },
          { name: 'linear', state: 'ready', isAuthNeeded: false, canLogin: true },
        ],
        reason: null,
      },
    });
    render(<McpGroup providerId="cursor" workspaceId={workspaceId} />);

    await screen.findByText('Needs sign-in');
    await screen.findByText('Ready');
    expect(screen.getAllByRole('button', { name: /Copy login command for/ })).toHaveLength(1);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('cursor_mcp_status', {
      repoPath: '/work/ledger-core',
    });
  });

  it('adds a note for a plugin server that mcp login cannot reach', async () => {
    stubStoryInvoke({
      cursor_mcp_status: {
        servers: [
          {
            name: 'plugin-acme-acme',
            state: 'requires_authentication',
            isAuthNeeded: true,
            canLogin: false,
          },
        ],
        reason: null,
      },
    });
    render(<McpGroup providerId="cursor" workspaceId={workspaceId} />);

    await screen.findByText(/sign in with mcp login/);
    expect(screen.queryByRole('button', { name: /Copy login command/ })).toBeNull();
  });

  it('says why a list could not be read', async () => {
    stubStoryInvoke({ cursor_mcp_status: { servers: [], reason: 'not_installed' } });
    render(<McpGroup providerId="cursor" workspaceId={workspaceId} />);

    await screen.findByText("The Cursor CLI isn't installed.");
  });

  it('lists the Codex servers once and copies a login command with no folder change', async () => {
    useAppStore.setState({ projects: [] });
    stubStoryInvoke({
      codex_mcp_status: {
        servers: [
          { name: 'figma', state: 'not_logged_in', isAuthNeeded: true, canLogin: true },
          { name: 'ledger-core', state: 'unsupported', isAuthNeeded: false, canLogin: false },
        ],
        reason: null,
      },
    });
    render(<McpGroup providerId="codex" workspaceId={workspaceId} />);

    await screen.findByText('Needs sign-in');
    await screen.findByText('Ready');
    expect(screen.getAllByRole('button', { name: /Copy login command for/ })).toHaveLength(1);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('codex_mcp_status');
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith('cursor_mcp_status', expect.anything());
  });

  it('says the Codex CLI is missing', async () => {
    stubStoryInvoke({ codex_mcp_status: { servers: [], reason: 'not_installed' } });
    render(<McpGroup providerId="codex" workspaceId={workspaceId} />);

    await screen.findByText("The Codex CLI isn't installed.");
  });

  it('shows nothing for a workspace with no repository', () => {
    useAppStore.setState({ projects: [repo({ kind: 'folder' })] });
    const { container } = render(<McpGroup providerId="cursor" workspaceId={workspaceId} />);
    expect(container.firstChild).toBeNull();
  });

  it('refreshes the list after a timeout without remounting', async () => {
    let calls = 0;
    stubStoryInvoke({
      cursor_mcp_status: () => {
        calls += 1;
        return calls === 1
          ? { servers: [], reason: 'timed_out' }
          : {
              servers: [{ name: 'figma', state: 'ready', isAuthNeeded: false, canLogin: true }],
              reason: null,
            };
      },
    });
    render(<McpGroup providerId="cursor" workspaceId={workspaceId} />);

    await screen.findByText("The server list didn't answer in time.");
    fireEvent.click(screen.getByRole('button', { name: 'Refresh MCP servers in ledger-core' }));

    await screen.findByText('Ready');
    expect(screen.queryByText("The server list didn't answer in time.")).toBeNull();
    expect(calls).toBe(2);
  });

  it('shows a disabled Codex server as Disabled and not as Ready', async () => {
    useAppStore.setState({ projects: [] });
    stubStoryInvoke({
      codex_mcp_status: {
        servers: [{ name: 'figma', state: 'disabled', isAuthNeeded: false, canLogin: true }],
        reason: null,
      },
    });
    render(<McpGroup providerId="codex" workspaceId={workspaceId} />);

    await screen.findByText('Disabled');
    expect(screen.queryByText('Ready')).toBeNull();
    expect(screen.queryByRole('button', { name: /Copy login command for/ })).toBeNull();
  });
});
