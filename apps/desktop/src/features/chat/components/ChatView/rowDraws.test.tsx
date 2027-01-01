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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import { PERF_COUNT_NAMES } from '../../../../shared/lib/perfCountNames';
import { perfSeam } from '../../../../shared/lib/perfSeam';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ChatView } from '.';

const SESSION = aSession({
  id: brandId<SessionId>({ value: 'session-ledger' }),
  goal: 'Settle the ledger',
});
const AGENT = anAgent({
  id: brandId<AgentId>({ value: 'agent-ledger' }),
  sessionId: SESSION.id,
  status: 'running',
});
const LIVE_RUN = brandId<ProviderRunId>({ value: 'run-live' });
const FINISHED_TURNS = 6;
const DELTAS = 10;
const TABLE =
  '| file | rows |\n| --- | --- |\n| ledger.ts | 12 |\n\n```ts\nexport const rows = 12;\n```\n';

type AtParams = {
  readonly second: number;
};

const at = ({ second }: AtParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.UTC(2026, 9, 20, 9, 0, second)).toISOString() });

const finishedTurn = (turn: number): ReadonlyArray<TurnEvent> => {
  const runId = brandId<ProviderRunId>({ value: `run-${turn}` });
  const stamp = at({ second: turn });
  const toolUseId = `tool-${turn}`;
  return [
    { kind: 'user_text', runId, text: `Check batch ${turn}`, at: stamp },
    { kind: 'tool_call_start', runId, toolUseId, toolName: 'Read', input: {}, at: stamp },
    { kind: 'tool_call_end', runId, toolUseId, output: 'ok', isError: false, at: stamp },
    { kind: 'assistant_text', runId, delta: `Batch ${turn} is settled.\n\n${TABLE}`, at: stamp },
    { kind: 'done', runId, at: stamp },
  ];
};

const delta = (index: number): TurnEvent => ({
  kind: 'assistant_text',
  runId: LIVE_RUN,
  delta: `word${index} `,
  at: at({ second: 50 }),
});

const HISTORY: ReadonlyArray<TurnEvent> = [
  ...Array.from({ length: FINISHED_TURNS }, (_, turn) => finishedTurn(turn)).flat(),
  { kind: 'user_text', runId: LIVE_RUN, text: 'And the last one', at: at({ second: 49 }) },
  delta(0),
];

let useAppStore: StoryStore;

const write = (events: ReadonlyArray<TurnEvent>): void => {
  act(() => {
    useAppStore.setState({ transcripts: { [AGENT.id]: events } });
  });
};

const drawsWhileStreaming = (): ReadonlyMap<string, number> => {
  const draws = new Map<string, number>();
  perfSeam.counter = ({ name, detail }) => {
    if (name === PERF_COUNT_NAMES.chatRowDrawn && detail !== undefined) {
      draws.set(detail, (draws.get(detail) ?? 0) + 1);
    }
  };
  let events = HISTORY;
  for (let index = 1; index <= DELTAS; index += 1) {
    events = [...events, delta(index)];
    write(events);
  }
  perfSeam.counter = null;
  return draws;
};

beforeAll(async () => {
  installFakeResizeObserver();
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({});
  await openStorySqlite();
  useAppStore.setState({
    sessions: [SESSION],
    sessionPhaseRuns: { [SESSION.id]: [AGENT] },
    agentTurnState: {
      [AGENT.id]: { kind: 'running', runId: LIVE_RUN, startedAt: at({ second: 49 }) },
    },
    transcripts: { [AGENT.id]: HISTORY },
  });
});

afterEach(() => {
  perfSeam.counter = null;
  cleanup();
});

describe('the rows of a chat while a reply streams', () => {
  it.each(['record', 'conversation'] as const)(
    'draws no finished row again for a new word, in %s',
    (mode) => {
      render(
        <ToastProvider>
          <ChatView session={SESSION} agentId={AGENT.id} hasComposer={false} mode={mode} />
        </ToastProvider>,
      );
      expect(screen.getByText('Check batch 0').isConnected).toBe(true);

      const draws = drawsWhileStreaming();

      expect([...draws.keys()].filter((key) => !key.startsWith('text-run-live'))).toEqual([]);
    },
  );
});
