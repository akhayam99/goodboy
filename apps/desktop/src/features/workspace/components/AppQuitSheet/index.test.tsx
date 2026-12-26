// @vitest-environment happy-dom

type QuitHandler = (event: { readonly payload: unknown }) => void;

const insertTurnEventsBatch = vi.hoisted(() => vi.fn<() => Promise<void>>(async () => undefined));

const quit = vi.hoisted((): { handlers: Map<string, QuitHandler> } => ({ handlers: new Map() }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({ insertTurnEventsBatch }),
);
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: async (event: string, handler: QuitHandler) => {
      quit.handlers.set(event, handler);
      return () => quit.handlers.delete(event);
    },
  }),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { CancelOutcome } from '../../../../store/slices/turn/cancelTurnConfirmed';
import { AppQuitSheet } from '.';

const AT = brandId<IsoDateTime>({ value: '2026-12-25T09:00:00.000Z' });

const session = aSession({ goal: 'Retry the notify-relay webhook' });
const agent = anAgent({ sessionId: session.id, status: 'running' });

let useAppStore: StoryStore;

type SendParams = {
  readonly event: string;
  readonly payload?: unknown;
};

const send = async ({ event, payload = null }: SendParams): Promise<void> => {
  await waitFor(() => expect(quit.handlers.has(event)).toBe(true));
  await act(async () => {
    quit.handlers.get(event)?.({ payload });
  });
};

const ask = (count: number): Promise<void> =>
  send({ event: 'goodboy://quit-ask', payload: { id: 7, count } });

type WorkParams = {
  readonly cancelTurnConfirmed: () => Promise<CancelOutcome>;
};

const workInThisWindow = ({ cancelTurnConfirmed }: WorkParams): void => {
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [agent] },
    agentTurnState: {
      [agent.id]: {
        kind: 'running',
        runId: brandId<ProviderRunId>({ value: 'run-first' }),
        startedAt: AT,
      },
    },
    cancelTurnConfirmed,
  });
};

const calledCommands = (): ReadonlyArray<string> =>
  storySpies.tauriInvoke.mock.calls.map(([command]) => String(command));

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  quit.handlers.clear();
  vi.stubGlobal('__TAURI_INTERNALS__', {});
  stubStoryInvoke({
    app_quit_claim: null,
    app_quit_confirm: null,
    app_quit_stopped: null,
    turn_list_live: ['run-first'],
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the question before Goodboy quits', () => {
  it('answers at once, so the two second fallback never cuts the question', async () => {
    render(<AppQuitSheet />);

    await ask(3);

    screen.getByRole('dialog', { name: '3 agents still at work' });
    screen.getByRole('button', { name: 'Stop 3 agents and quit' });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('app_quit_claim', { id: 7 });
  });

  it('counts one agent as one agent', async () => {
    render(<AppQuitSheet />);

    await ask(1);

    screen.getByRole('button', { name: 'Stop 1 agent and quit' });
  });

  it('Cancel keeps Goodboy open and stops nothing', async () => {
    render(<AppQuitSheet />);
    await ask(2);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calledCommands()).not.toContain('app_quit_confirm');
  });

  it('says why and lets you try again when the quit fails', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    stubStoryInvoke({
      app_quit_claim: null,
      app_quit_confirm: () => Promise.reject(new Error('the app is busy')),
    });
    render(<AppQuitSheet />);
    await ask(2);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Stop 2 agents and quit' }));
    });

    expect(reportError).toHaveBeenCalledTimes(1);
    screen.getByRole('button', { name: 'Stop 2 agents and quit' });
  });

  it('keeps quiet when an agent is still at work, so the app waits its five seconds', async () => {
    const cancelTurnConfirmed = vi.fn(async (): Promise<CancelOutcome> => ({
      outcome: 'still_running',
      exitedAt: null,
    }));
    workInThisWindow({ cancelTurnConfirmed });
    render(<AppQuitSheet />);

    await send({ event: 'goodboy://quit-stop' });

    await waitFor(() => expect(cancelTurnConfirmed).toHaveBeenCalled());
    await act(async () => {
      await Promise.resolve();
    });
    expect(calledCommands()).not.toContain('app_quit_stopped');
  });

  it('keeps quiet when stopping the agents fails', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    const cancelTurnConfirmed = vi.fn(() => Promise.reject(new Error('the app is busy')));
    workInThisWindow({ cancelTurnConfirmed });
    render(<AppQuitSheet />);

    await send({ event: 'goodboy://quit-stop' });

    await waitFor(() => expect(cancelTurnConfirmed).toHaveBeenCalled());
    await act(async () => {
      await Promise.resolve();
    });
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(calledCommands()).not.toContain('app_quit_stopped');
  });

  it('stops the agents of this window as stopped by you, then tells the app', async () => {
    const cancelTurnConfirmed = vi.fn(async (): Promise<CancelOutcome> => ({
      outcome: 'exited',
      exitedAt: AT,
    }));
    workInThisWindow({ cancelTurnConfirmed });
    render(<AppQuitSheet />);

    await send({ event: 'goodboy://quit-stop' });

    await waitFor(() => expect(calledCommands()).toContain('app_quit_stopped'));
    expect(cancelTurnConfirmed).toHaveBeenCalledWith({
      sessionId: session.id,
      agentId: agent.id,
      reason: 'leave',
    });
  });

  it('tells the app only once the last words of the agents are saved', async () => {
    let finishWrite: () => void = () => undefined;
    insertTurnEventsBatch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishWrite = resolve;
        }),
    );
    render(<AppQuitSheet />);
    useAppStore.getState().appendTurnEvent(agent.id, session.id, {
      kind: 'assistant_text',
      runId: brandId<ProviderRunId>({ value: 'run-first' }),
      delta: 'The webhook retries twice now.',
      at: AT,
    });

    await send({ event: 'goodboy://quit-stop' });
    await waitFor(() => expect(insertTurnEventsBatch).toHaveBeenCalledOnce());
    expect(calledCommands()).not.toContain('app_quit_stopped');
    finishWrite();

    await waitFor(() => expect(calledCommands()).toContain('app_quit_stopped'));
  });
});
