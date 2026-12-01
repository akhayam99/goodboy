// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { useAppStore } from '../../../../../store';
import { selectWorkspaceKindRouting } from '../../../../../store/slices/agents/selectWorkspaceKindRouting';
import { DEFAULT_PERMISSION_MODE } from '../../../../../features/permissions/modeCopy';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { OnboardingScene } from './OnboardingScene';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  await resetStoryStore();
});
afterEach(() => {
  cleanup();
  clearSceneInvoke();
  window.history.replaceState(null, '', '/');
});

type MountParams = {
  readonly query: string;
};

const mount = async ({ query }: MountParams): Promise<void> => {
  window.history.replaceState(null, '', `/?scene=onboarding${query}`);
  render(
    <ToastProvider>
      <OnboardingScene />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

const shownStep = (): string | null =>
  screen.queryByRole('dialog', { name: 'Goodboy setup' })?.getAttribute('data-step') ?? null;

type ButtonParams = {
  readonly name: string | RegExp;
};

const BUTTON_WAIT_MS = 5000;

const FIRST_TASK = 'Retry failed payouts with backoff in payments-api';

const enabledButton = async ({ name }: ButtonParams): Promise<HTMLElement> =>
  waitFor(
    () => {
      const button = screen.getByRole('button', { name });
      expect(button.hasAttribute('disabled')).toBe(false);
      return button;
    },
    { timeout: BUTTON_WAIT_MS },
  );

const workspaceNames = (): ReadonlyArray<string> =>
  useAppStore.getState().workspaces.map((workspace) => workspace.name);

describe('onboarding scene', () => {
  it('opens on the step its id names, with no workspace before one is made', async () => {
    await mount({ query: '&step=agents' });

    await waitFor(() => expect(shownStep()).toBe('agents'));
    expect(workspaceNames()).toEqual([]);
  });

  it('takes a workspace state by name for the steps after Workspace', async () => {
    await mount({ query: '&step=tools&ws=folder' });

    await waitFor(() => expect(shownStep()).toBe('tools'), { timeout: 5000 });
    expect(workspaceNames()).toEqual(['Acme docs']);
  });

  it('seeds the agents state it names', async () => {
    await mount({ query: '&step=agents&agents=none' });

    const connected = useAppStore
      .getState()
      .providers.filter((provider) => provider.connection === 'connected');
    expect(connected).toEqual([]);
  });

  it('shows an old Claude CLI as needing an update, with the action on the row', async () => {
    await mount({ query: '&step=agents&agents=outdated' });

    const row = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-row="anthropic"]');
      if (found === null) {
        throw new Error('no Claude row');
      }
      return within(found);
    });
    await row.findByText('Update needed');
    row.getByText('Claude Code 2.1.37 found. Goodboy needs 2.1.41 or later');
    row.getByRole('button', { name: 'Update Claude Code' });
  });

  it('connects Linear with a mock account and asks for no key', async () => {
    await mount({ query: '&step=tools' });
    expect(shownStep()).toBe('tools');

    fireEvent.click(await enabledButton({ name: 'Connect Linear' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Connect Linear' })).toBeNull(),
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    const state = useAppStore.getState();
    const workspaceId = state.currentWorkspaceId;
    expect(
      (workspaceId === null ? [] : (state.workspaceIntegrations[workspaceId] ?? [])).map(
        (binding) => binding.provider,
      ),
    ).toEqual(['linear']);
  });

  it('falls back to Agents on an old numbered step', async () => {
    await mount({ query: '&step=1' });

    await waitFor(() => expect(shownStep()).toBe('agents'));
  });

  it('walks from the folder pick to a running first session with no native call', async () => {
    await mount({ query: '&step=workspace' });
    expect(shownStep()).toBe('workspace');

    fireEvent.click(await enabledButton({ name: /Choose folder/ }));
    fireEvent.click(await enabledButton({ name: /Create workspace/ }));

    await waitFor(() => expect(shownStep()).toBe('first-session'), { timeout: 5000 });
    expect(workspaceNames()).toEqual(['Harborline']);
    const state = useAppStore.getState();
    expect(
      state.projects
        .filter((project) => project.workspaceId === state.currentWorkspaceId)
        .map((project) => project.name),
    ).toEqual(['payments-api', 'ledger-core', 'notify-relay']);

    fireEvent.change(await screen.findByRole('textbox', { name: 'Start a run' }), {
      target: { value: FIRST_TASK },
    });
    const demoAnchor = '[data-step="first-session"] [data-demo-anchor="setup-first-start"]';
    expect(document.querySelector(demoAnchor)?.textContent).toContain('Start');
    fireEvent.click(await enabledButton({ name: /^Start/ }));

    await waitFor(() => expect(shownStep()).toBeNull(), { timeout: 5000 });
    expect(screen.queryByText(/not found/)).toBeNull();
    await screen.findByRole('textbox', { name: 'Message to the agent' });
    const session = useAppStore.getState().currentSessionId;
    const agent = session === null ? null : useAppStore.getState().selectedAgentId[session];
    const events =
      agent === null || agent === undefined ? [] : useAppStore.getState().transcripts[agent];
    expect(events?.[0]).toMatchObject({ kind: 'user_text', text: FIRST_TASK });
    await waitFor(
      () =>
        expect(
          (agent === null || agent === undefined
            ? []
            : (useAppStore.getState().transcripts[agent] ?? [])
          ).some((event) => event.kind === 'assistant_text'),
        ).toBe(true),
      { timeout: 4000 },
    );
  }, 20000);

  it('answers with no GitHub only when the scene is told so', async () => {
    await mount({ query: '&step=agents' });
    expect(useAppStore.getState().githubStatus?.available).toBe(true);
    cleanup();
    await resetStoryStore();

    await mount({ query: '&step=agents&github=none' });
    expect(useAppStore.getState().githubStatus).toBeNull();
  });

  it('starts the first task on the provider and edit mode the composer showed', async () => {
    await mount({ query: '&step=workspace' });
    fireEvent.click(await enabledButton({ name: /Choose folder/ }));
    fireEvent.click(await enabledButton({ name: /Create workspace/ }));
    await waitFor(() => expect(shownStep()).toBe('first-session'), { timeout: 5000 });
    const state = useAppStore.getState();
    const workspaceId = state.currentWorkspaceId;
    if (workspaceId === null) {
      throw new Error('no workspace');
    }
    const shown = selectWorkspaceKindRouting({ state, workspaceId, kind: 'auto' });
    const draftMode = state.sessionDrafts[workspaceId]?.permissionMode ?? DEFAULT_PERMISSION_MODE;

    fireEvent.change(await screen.findByRole('textbox', { name: 'Start a run' }), {
      target: { value: FIRST_TASK },
    });
    fireEvent.click(await enabledButton({ name: /^Start/ }));

    await waitFor(() => expect(shownStep()).toBeNull(), { timeout: 5000 });
    const after = useAppStore.getState();
    const sessionId = after.currentSessionId;
    const agentId = sessionId === null ? undefined : after.selectedAgentId[sessionId];
    const events = agentId === undefined || agentId === null ? [] : after.transcripts[agentId];
    expect(events?.[0]).toMatchObject({ kind: 'user_text', provider: shown.provider });
    expect(after.sessions.find((session) => session.id === sessionId)?.permissionMode).toBe(
      draftMode,
    );
  }, 20000);

  it('tells the visitor setup stays open when Skip closes it in the directed scene', async () => {
    await mount({ query: '&step=first-session&ws=repo&director=1' });
    await waitFor(() => expect(shownStep()).toBe('first-session'), { timeout: 5000 });

    fireEvent.click(await enabledButton({ name: 'Skip' }));

    await waitFor(() => expect(shownStep()).toBeNull(), { timeout: 3000 });
    await waitFor(() => expect(shownStep()).toBe('first-session'), { timeout: 4000 });
    const messages = useAppStore.getState().undoNotices.map((notice) => notice.toast.message);
    expect(messages).toEqual(['Setup stays open in the demo.']);
  }, 20000);
});
