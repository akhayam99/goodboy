// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { Project } from '@goodboy/types';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import { buildStoryProject } from '../../../../../../test/storyHarness';
import { useAppStore } from '../../../../../../store';
import { McpGroup } from './index';

const { statusFor } = vi.hoisted(() => ({ statusFor: vi.fn() }));

vi.mock('../../../../cursorMcp/cursorMcpStatus', () => ({ cursorMcpStatus: statusFor }));

const workspaceId = nextWorkspaceId();

const repo = (overrides: Partial<Project>): Project =>
  buildStoryProject({
    id: nextProjectId(),
    workspaceId,
    name: 'ledger-core',
    rootPath: '/work/ledger-core',
    kind: 'repo',
    ...overrides,
  });

beforeEach(() => {
  statusFor.mockReset();
  useAppStore.setState({ projects: [repo({})] });
});

afterEach(cleanup);

describe('McpGroup', () => {
  it('lists the servers of a repo and offers the login command for one that needs it', async () => {
    statusFor.mockResolvedValue({
      servers: [
        { name: 'figma', state: 'requires_authentication', isAuthNeeded: true, canLogin: true },
        { name: 'linear', state: 'ready', isAuthNeeded: false, canLogin: true },
      ],
      reason: null,
    });
    render(<McpGroup workspaceId={workspaceId} />);

    await waitFor(() => expect(screen.getByText('Needs sign-in')).toBeDefined());
    expect(statusFor).toHaveBeenCalledWith({ repoPath: '/work/ledger-core' });
    expect(screen.getByText('Ready')).toBeDefined();
    expect(screen.getAllByRole('button', { name: /Copy login command for/ })).toHaveLength(1);
  });

  it('adds a note for a plugin server that mcp login cannot reach', async () => {
    statusFor.mockResolvedValue({
      servers: [
        {
          name: 'plugin-acme-acme',
          state: 'requires_authentication',
          isAuthNeeded: true,
          canLogin: false,
        },
      ],
      reason: null,
    });
    render(<McpGroup workspaceId={workspaceId} />);

    await waitFor(() => expect(screen.getByText(/cannot sign in with mcp login/)).toBeDefined());
    expect(screen.queryByRole('button', { name: /Copy login command/ })).toBeNull();
  });

  it('says why a list could not be read', async () => {
    statusFor.mockResolvedValue({ servers: [], reason: 'not_installed' });
    render(<McpGroup workspaceId={workspaceId} />);

    await waitFor(() => expect(screen.getByText('The Cursor CLI is not installed.')).toBeDefined());
  });

  it('shows nothing for a workspace with no repository', () => {
    useAppStore.setState({ projects: [repo({ kind: 'folder' })] });
    const { container } = render(<McpGroup workspaceId={workspaceId} />);
    expect(container.firstChild).toBeNull();
    expect(statusFor).not.toHaveBeenCalled();
  });
});
