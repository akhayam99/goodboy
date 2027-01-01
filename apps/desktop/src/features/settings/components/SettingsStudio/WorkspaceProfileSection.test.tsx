// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { WorkspaceId, WorkspaceProfile } from '@goodboy/types';

const WORKSPACE_ID = 'ws-harborline' as WorkspaceId;

const { state } = vi.hoisted(() => ({
  state: {
    workspaces: [] as ReadonlyArray<{ id: string; profile?: WorkspaceProfile }>,
    loadWorkspaceProfile: vi.fn(async () => undefined),
    updateWorkspaceProfile: vi.fn(async () => undefined),
    reportError: vi.fn(async () => undefined),
    workspaceLearnings: {},
    loadWorkspaceLearnings: vi.fn(async () => undefined),
    setContextItemStatus: vi.fn(async () => undefined),
    navigate: vi.fn(),
    settings: {},
    projects: [],
    currentWorkspaceId: null,
  },
}));

vi.mock('../../../../store', () => ({
  useAppStore: Object.assign(<T,>(selector: (s: typeof state) => T) => selector(state), {
    getState: () => state,
  }),
}));

import { WorkspaceProfileSection } from './WorkspaceProfileSection';

beforeEach(() => {
  vi.clearAllMocks();
  state.workspaces = [
    {
      id: WORKSPACE_ID,
      profile: {
        roles: ['Tech Lead'],
        aboutWork: 'Leads the payments platform team.',
        workingRules: null,
        explainMore: [],
      },
    },
  ];
});
afterEach(cleanup);

describe('WorkspaceProfileSection', () => {
  it('shows the stored fields under what agents know', () => {
    render(<WorkspaceProfileSection workspaceId={WORKSPACE_ID} />);

    screen.getByRole('region', { name: 'What agents know about you' });
    expect(screen.getByRole('button', { name: 'Remove Tech Lead' })).toBeDefined();
    expect((screen.getByLabelText('What you work on') as HTMLTextAreaElement).value).toBe(
      'Leads the payments platform team.',
    );
  });

  it('saves the trimmed profile when a text field loses focus', async () => {
    render(<WorkspaceProfileSection workspaceId={WORKSPACE_ID} />);
    const work = screen.getByLabelText('What you work on');

    fireEvent.change(work, { target: { value: '  Owns the ledger schema.  ' } });
    fireEvent.blur(work);

    await waitFor(() =>
      expect(state.updateWorkspaceProfile).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        profile: {
          roles: ['Tech Lead'],
          aboutWork: 'Owns the ledger schema.',
          workingRules: null,
          explainMore: [],
        },
      }),
    );
  });

  it('spends no write when nothing changed', () => {
    render(<WorkspaceProfileSection workspaceId={WORKSPACE_ID} />);

    fireEvent.blur(screen.getByLabelText('What you work on'));

    expect(state.updateWorkspaceProfile).not.toHaveBeenCalled();
  });

  it('saves right away when a role is removed', async () => {
    render(<WorkspaceProfileSection workspaceId={WORKSPACE_ID} />);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Tech Lead' }));

    await waitFor(() =>
      expect(state.updateWorkspaceProfile).toHaveBeenCalledWith(
        expect.objectContaining({ profile: expect.objectContaining({ roles: [] }) }),
      ),
    );
  });
});
