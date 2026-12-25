// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { getCapabilities } from '@goodboy/core/providers';
import { Profiler } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import type { VoiceTurnItem } from '@goodboy/types';
import {
  emptyOverrides,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import type { VoiceHistoryStepEntry } from '../../../store/slices/voice/state';
import { turnEntryOf } from '../turnEntryOf';
import { AgentWorking } from './AgentWorking';
import { AssistantPane } from './AssistantPane/index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ open_privacy_settings: () => null, voice_engine_warm: () => undefined });
  store.setState({ sessions: [A], currentSessionId: A.id, currentWorkspaceId: A.workspaceId });
});

afterEach(() => {
  cleanup();
});

type SeedParams = {
  readonly status: 'running' | 'done' | 'failed' | 'cancelled' | 'stopped';
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly steps?: ReadonlyArray<VoiceHistoryStepEntry>;
};

const seed = ({ status, items, steps = [] }: SeedParams): void => {
  const entry = turnEntryOf({
    id: 'turn-one',
    said: 'what needs me',
    source: 'typed',
    outcome: status === 'running' ? '' : 'Answered',
    status,
    steps,
    createdAt: new Date().toISOString(),
    languages: ['en'],
    items,
    place: { label: '', refs: [] },
    workspaceId: A.workspaceId,
  });
  store.setState((state) => ({
    voiceTurns: { ...state.voiceTurns, 'turn-one': entry },
    voiceTurnIds: ['turn-one', ...state.voiceTurnIds],
  }));
};

const lineText = (): string | null =>
  document.querySelector('[data-assistant-working]')?.textContent ?? null;

const READ: VoiceTurnItem = {
  kind: 'read',
  tool: 'look.sessions',
  label: 'Your sessions',
  concluded: '5 sessions',
  isUntrusted: false,
};

const STEP: VoiceHistoryStepEntry = {
  index: 0,
  commandId: 'board.filter',
  text: 'Filter board by payments-api',
  status: 'done',
  reason: null,
  touched: [],
  inverse: null,
  undoId: 'undo-0',
};

describe('the quiet working line', () => {
  it('says Thinking at once for a phrase that no turn holds yet', () => {
    act(() =>
      store.setState({
        voiceHeard: {
          id: 'heard-one',
          captureId: null,
          said: 'what needs me',
          pendingWords: '',
          source: 'typed',
          language: null,
          verdict: 'working',
          error: null,
        },
      }),
    );
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByText('what needs me');
    expect(document.querySelectorAll('[data-assistant-working]')).toHaveLength(1);
    expect(lineText()).toMatch(/Thinking$/);
  });

  it('says Thinking before the first read, then what it looks at', () => {
    seed({ status: 'running', items: [] });
    const view = render(<AssistantPane onClose={() => undefined} />);

    expect(lineText()).toMatch(/Thinking$/);

    act(() =>
      store.setState((state) => {
        const turn = state.voiceTurns['turn-one'];
        return turn === undefined
          ? {}
          : { voiceTurns: { ...state.voiceTurns, 'turn-one': { ...turn, items: [READ] } } };
      }),
    );

    expect(lineText()).toMatch(/Looking at your sessions$/);
    view.unmount();
  });

  it('goes away with the answer', () => {
    seed({
      status: 'done',
      items: [READ, { kind: 'answer', markdown: 'Two need you.', refs: [], asOf: null }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(lineText()).toBeNull();
  });

  it('goes away with an action line', () => {
    seed({
      status: 'running',
      items: [{ kind: 'action', stepIndex: 0 }],
      steps: [STEP],
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(lineText()).toBeNull();
    screen.getByText('Filtered board by payments-api');
  });

  it('goes away with a question', () => {
    seed({
      status: 'running',
      items: [
        {
          kind: 'choice',
          question: 'Which one?',
          options: ['One', 'Two'],
          picked: null,
        },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(lineText()).toBeNull();
  });

  it('goes away with a failure and with a stop', () => {
    seed({ status: 'failed', items: [] });
    const view = render(<AssistantPane onClose={() => undefined} />);

    expect(lineText()).toBeNull();
    view.unmount();

    act(() =>
      store.setState((state) => {
        const turn = state.voiceTurns['turn-one'];
        return turn === undefined
          ? {}
          : { voiceTurns: { ...state.voiceTurns, 'turn-one': { ...turn, status: 'cancelled' } } };
      }),
    );
    render(<AssistantPane onClose={() => undefined} />);

    expect(lineText()).toBeNull();
  });
});

describe('the alive row', () => {
  const heard = {
    id: 'heard-one',
    captureId: null,
    said: 'what needs me',
    pendingWords: '',
    source: 'typed',
    language: null,
    verdict: 'working',
    error: null,
  } as const;

  it('shows the blue dot, the provider glyph and the model name beside the words', () => {
    act(() =>
      store.setState({
        voiceHeard: heard,
        voiceWorkingBy: { providerId: 'anthropic', model: 'claude-sonnet-5-6', effort: 'medium' },
      }),
    );
    render(<AssistantPane onClose={() => undefined} />);

    const row = document.querySelector<HTMLElement>('[data-assistant-working]');
    expect(row?.querySelector('[role="img"][aria-label="Working"]')).not.toBeNull();
    expect(row?.querySelector('svg')).not.toBeNull();
    expect(row?.querySelector('[data-working-agent]')?.textContent).toBe('Sonnet 5.6');
    expect(lineText()).toBe('Sonnet 5.6Thinking');
  });

  it('swaps glyph and name in place when another provider takes over', () => {
    act(() =>
      store.setState({
        voiceHeard: heard,
        voiceWorkingBy: { providerId: 'anthropic', model: 'claude-sonnet-5-6' },
      }),
    );
    render(<AssistantPane onClose={() => undefined} />);
    const before = document.querySelector('[data-assistant-working] svg')?.outerHTML;

    act(() => store.setState({ voiceWorkingBy: { providerId: 'codex', model: 'gpt-5.6-luna' } }));

    expect(document.querySelectorAll('[data-assistant-working]')).toHaveLength(1);
    expect(document.querySelector('[data-assistant-working] svg')?.outerHTML).not.toBe(before);
    expect(document.querySelector('[data-working-agent]')?.textContent).not.toBe('Sonnet 5.6');
    expect(lineText()).toContain('Thinking');
  });
});

describe('the alive row before any attempt', () => {
  it('shows the saved model and is not drawn again when the same model resolves', () => {
    const onRender = vi.fn();
    store.setState({
      voiceWorkingBy: null,
      providers: [
        {
          id: 'anthropic',
          binary: 'anthropic',
          capabilities: getCapabilities({ id: 'anthropic' }),
          connection: 'connected',
          version: null,
          identity: null,
          label: 'anthropic',
          error: null,
          docsUrl: '',
        },
      ],
      workspaceOverrides: {
        [A.workspaceId]: {
          ...emptyOverrides,
          taskModels: {
            voice_coordinator: { providerId: 'anthropic', model: 'claude-haiku-5-5' },
          },
        },
      },
    });
    render(
      <Profiler id="row" onRender={onRender}>
        <AgentWorking label={null} />
      </Profiler>,
    );

    expect(document.querySelector('[data-working-agent]')?.textContent).toBe('Haiku 5.5');
    const drawn = onRender.mock.calls.length;
    act(() => store.setState((state) => ({ providers: [...state.providers] })));

    expect(onRender).toHaveBeenCalledTimes(drawn);
  });

  it('keeps the dot, the glyph and the name in one group apart from the words', () => {
    render(<AgentWorking label={null} />);

    const group = document.querySelector('[data-working-agent]')?.parentElement;
    expect(group?.querySelector('[role="img"][aria-label="Working"]')).not.toBeNull();
    expect(group?.querySelector('svg')).not.toBeNull();
    expect(group?.textContent).not.toContain('Thinking');
  });
});

describe('a long step', () => {
  it('shows the whole reason of a failed step, never cut', () => {
    seed({
      status: 'done',
      items: [{ kind: 'action', stepIndex: 0 }],
      steps: [
        {
          ...STEP,
          status: 'failed',
          reason:
            'The host said no because the branch of notify-relay has a rule that asks for two reviews first',
          undoId: null,
        },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const row = document.querySelector<HTMLElement>('[data-voice-step="failed"]');
    expect(row?.textContent).toContain('has a rule that asks for two reviews first');
  });
});
