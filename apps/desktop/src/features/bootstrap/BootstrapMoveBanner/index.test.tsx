// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Project } from '@goodboy/types';
import { aProject, aSession, TEST_NOW } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';

let useAppStore: StoryStore;
let BootstrapMoveBanner: typeof import('./index').BootstrapMoveBanner;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ BootstrapMoveBanner } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

const session = aSession({ goal: 'First lap' });
const other = aSession({ goal: 'Plan the chart', workspaceId: session.workspaceId });

type Resume = ReturnType<StoryStore['getState']>['resumeBootstrapMove'];

type SeedParams = {
  readonly resume: Resume;
};

const seed = ({ resume }: SeedParams): Project => {
  const project = aProject({ workspaceId: session.workspaceId, name: 'cascadia', kind: 'repo' });
  useAppStore.setState({
    sessions: [session, other],
    projects: [project],
    bootstrapPhase: {
      [project.id]: {
        stage: 'moving',
        firstLapSessionId: session.id,
        bootstrapSessionId: null,
        snapshotId: null,
        worktreePath: null,
        branch: null,
        updatedAt: TEST_NOW,
      },
    },
    resumeBootstrapMove: resume,
  });
  return project;
};

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('BootstrapMoveBanner', () => {
  it('finishes an interrupted move once and says it while it runs', () => {
    const resume = vi.fn<Resume>(() => new Promise(() => undefined));
    const project = seed({ resume });
    const { rerender } = render(<BootstrapMoveBanner sessionId={session.id} />);
    rerender(<BootstrapMoveBanner sessionId={session.id} />);

    screen.getByText('Moving your work to a new branch');
    expect(resume.mock.calls).toEqual([[{ projectId: project.id }]]);
  });

  it('keeps the reason on screen once an undone move left the project in its folder', async () => {
    seed({
      resume: async () => {
        useAppStore.setState((state) => ({
          bootstrapPhase: {},
          projects: state.projects.map((project) => ({ ...project, kind: 'folder' })),
        }));
        return { kind: 'refused', reason: 'failed', message: 'The copy did not match.' };
      },
    });
    render(<BootstrapMoveBanner sessionId={session.id} />);

    expect((await screen.findByRole('alert')).textContent).toContain('The copy did not match.');
    expect(screen.queryByText('Moving your work to a new branch')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows why the move could not even be undone, and tries again on Retry', async () => {
    const resume = vi
      .fn<Resume>(() => new Promise(() => undefined))
      .mockRejectedValueOnce(new Error('database is locked'));
    seed({ resume });
    render(<BootstrapMoveBanner sessionId={session.id} />);

    expect((await screen.findByRole('alert')).textContent).toContain('database is locked');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('Moving your work to a new branch');
    await waitFor(() => expect(resume).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders nothing for a session that owns no move', () => {
    seed({ resume: () => new Promise(() => undefined) });
    const { container } = render(<BootstrapMoveBanner sessionId={other.id} />);

    expect(container.textContent).toBe('');
  });
});
