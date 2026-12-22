// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CommandCenter } from '../../../../app/components/AppTopBar/CommandCenter';
import { NAMES } from '../../../../shared/utils/names';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import type { VoicePorts } from '../../../commands/voicePorts';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { CONFIRM_EXPIRED } from '../../confirmExpired';
import { CONFIRM_IDLE_MS } from '../../confirmIdleMs';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { seedUnderstand } from '../../seedUnderstand';
import { turnEntryOf } from '../../turnEntryOf';
import { VoiceControlBridge } from '../VoiceControlBridge';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_engine_warm: () => undefined,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

type SpeakParams = {
  readonly text: string;
  readonly ports: VoicePorts;
};

const realPorts = (): VoicePorts => ({
  ...voiceTestKit({ store }).ports,
  commands: COMMAND_MAP,
  understand: seedUnderstand,
  resolveArgs: resolveSpokenArgs,
});

const sendPorts = () => {
  const kit = voiceTestKit({ store });
  const ports: VoicePorts = {
    ...kit.ports,
    understand: async () => [{ commandId: 'test.send', args: { sessionId: B.id } }],
  };
  return { kit, ports };
};

const speak = async ({ text, ports }: SpeakParams): Promise<void> => {
  act(() => store.getState().voiceListen({ captureId: null, isFloating: true }));
  act(() => store.getState().setVoiceMic({ mic: 'ready' }));
  await act(async () => {
    await store.getState().submitUtterance({ text, language: 'en', source: 'voice', ports });
  });
};

const renderBar = () =>
  render(
    <>
      <VoiceControlBridge />
      <CommandCenter />
    </>,
  );

const peek = () => screen.getByRole('region', { name: ASSISTANT_NAME });

const queryPeek = () => screen.queryByRole('region', { name: ASSISTANT_NAME });

const pressJ = (): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'KeyJ', metaKey: true, cancelable: true }),
    );
  });
};

describe('the peek under the pill', () => {
  it('shows a result as one line with Undo and Open chat, and never a dimmer', async () => {
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });

    const surface = await waitFor(() => peek());
    expect(surface.querySelector('[data-voice-card="line"]')).not.toBeNull();
    within(surface).getByRole('button', { name: NAMES.undoVoiceCommand });
    within(surface).getByRole('button', { name: 'Open chat' });
    expect(document.querySelector('[data-dimmer], [data-scrim]')).toBeNull();
  });

  it('opens the chat from the peek and leaves the peek', async () => {
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });

    fireEvent.click(within(peek()).getByRole('button', { name: 'Open chat' }));

    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(store.getState().voicePeekId).toBeNull();
    expect(queryPeek()).toBeNull();
  });

  it('pins the confirm with its verb and never auto closes while it waits', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });

    const surface = peek();
    expect(surface.querySelector('[data-voice-card="peek-block"]')).not.toBeNull();
    within(surface).getByRole('button', { name: 'Send' });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    peek();
  });

  it('shows an open choice of the loop and runs the picked option without a new phrase', async () => {
    const entry = turnEntryOf({
      id: 'turn-choice',
      said: 'apri la sessione dei retry',
      source: 'voice',
      outcome: 'Waiting for your pick',
      status: 'running',
      steps: [],
      createdAt: new Date().toISOString(),
      languages: ['it'],
      items: [
        {
          kind: 'choice',
          question: 'Two sessions match retry. Which one?',
          options: ['Fix retry backoff', 'Retry queue cleanup'],
          picked: null,
        },
      ],
    });
    const pickTurnChoice = vi.fn(async () => true);
    renderBar();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    act(() => {
      store.setState({
        pickTurnChoice,
        voiceTurns: { [entry.id]: entry },
        voiceTurnIds: [entry.id],
        voicePeekId: 'peek-choice',
        voiceHeard: {
          id: entry.id,
          captureId: null,
          said: entry.said,
          pendingWords: 0,
          source: 'voice',
          language: 'it',
          verdict: 'planned',
          error: null,
        },
      });
    });

    const surface = await waitFor(() => peek());
    within(surface).getByText('Two sessions match retry. Which one?');
    fireEvent.click(within(surface).getByRole('option', { name: /Retry queue cleanup/ }));

    expect(pickTurnChoice).toHaveBeenCalledWith(
      expect.objectContaining({ turnId: 'turn-choice', optionIndex: 1 }),
    );
  });

  it('shows at most three lines of an answer', async () => {
    renderBar();
    await speak({ text: 'what is running', ports: realPorts() });

    const answer = await waitFor(() => {
      const found = peek().querySelector('[data-voice-card="answer"]');
      if (found === null) {
        throw new Error('no answer yet');
      }
      return found;
    });
    expect(answer.querySelectorAll('p').length).toBeLessThanOrEqual(3);
    expect(answer.querySelectorAll('p').length).toBeGreaterThan(0);
  });

  it('shows nothing under the pill while the chat pane is open', async () => {
    store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null });
    renderBar();
    await speak({ text: 'switch to light theme', ports: realPorts() });

    expect(queryPeek()).toBeNull();
  });
});

describe('Goodboy on ⌘J', () => {
  it('opens the pane on the first press and closes it on the second', () => {
    renderBar();

    pressJ();
    expect(store.getState().drawer?.kind).toBe('assistant');

    pressJ();
    expect(store.getState().drawer).toBeNull();
  });
});

describe('the yes that binds to the pinned confirm', () => {
  it('reads Expired after two minutes, then Ask again asks the phrase again', async () => {
    const { ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });
    const wait = store.getState().voiceConfirmWait;
    if (wait === null) {
      throw new Error('the confirm never asked');
    }
    store.setState({ voiceConfirmWait: { ...wait, askedAt: Date.now() - CONFIRM_IDLE_MS - 1000 } });

    let verdict: string | null = null;
    await act(async () => {
      verdict = await store.getState().runControl({
        control: { kind: 'confirm', index: null },
        said: 'yes',
        ports,
      });
    });

    expect(verdict).toBe('expired');
    const surface = await waitFor(() => peek());
    within(surface).getByText(CONFIRM_EXPIRED);
    const submit = vi.fn(async () => 'planned' as const);
    store.setState({ submitUtterance: submit });
    fireEvent.click(within(surface).getByRole('button', { name: 'Ask again' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ text: 'send it' }));
  });

  it('shows Expired with no Ask again when an earlier step already ran', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    await speak({
      text: 'mark it, then send it',
      ports: {
        ...ports,
        understand: async () => [
          { commandId: 'test.mark', args: { sessionId: B.id } },
          { commandId: 'test.send', args: { sessionId: B.id } },
        ],
      },
    });
    const planId = store.getState().voicePlan?.id ?? '';
    expect(kit.log).toEqual([`mark:${B.id}`]);

    await act(async () => {
      await store.getState().cancelPlan({ planId, reason: CONFIRM_EXPIRED });
    });

    const surface = await waitFor(() => peek());
    within(surface).getByText(CONFIRM_EXPIRED);
    expect(within(surface).queryByRole('button', { name: 'Ask again' })).toBeNull();
  });

  it('cancels the waiting confirm and closes the peek when the workspace changes', async () => {
    const { kit, ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });
    await waitFor(() => peek());

    act(() =>
      store.setState({
        currentSessionId: null,
        currentWorkspaceId: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
      }),
    );

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(queryPeek()).toBeNull();
    expect(kit.log).toEqual([]);
  });

  it('renews the two minutes when the confirm is shown again', async () => {
    const { ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });
    const first = store.getState().voiceConfirmWait;
    if (first === null) {
      throw new Error('the confirm never asked');
    }
    const old = Date.now() - 100_000;
    store.setState({ voiceConfirmWait: { ...first, askedAt: old } });

    cleanup();
    renderBar();

    await waitFor(() =>
      expect(store.getState().voiceConfirmWait?.askedAt ?? 0).toBeGreaterThan(old + 50_000),
    );
  });

  it('does not renew a confirm that already expired', async () => {
    const { ports } = sendPorts();
    renderBar();
    await speak({ text: 'send it', ports });
    const first = store.getState().voiceConfirmWait;
    if (first === null) {
      throw new Error('the confirm never asked');
    }
    const old = Date.now() - CONFIRM_IDLE_MS - 5000;
    store.setState({ voiceConfirmWait: { ...first, askedAt: old } });

    act(() =>
      store.getState().renewConfirmWait({ planId: first.planId, stepIndex: first.stepIndex }),
    );

    expect(store.getState().voiceConfirmWait?.askedAt).toBe(old);
  });
});
