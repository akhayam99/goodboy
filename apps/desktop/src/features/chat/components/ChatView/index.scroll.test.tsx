// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { Profiler } from 'react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type Session,
  type TurnEvent,
} from '@goodboy/types';
import { aSession, anAgent, nextAgentId, nextProviderRunId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listPendingSlackDraftsForSession: async () => [],
    listArtifactComments: async () => [],
    saveAgentQueuedMessages: async () => undefined,
    getAgentHandoff: async () => null,
  }),
);
vi.mock('../../../../features/chat/turn', async () => {
  const actual = await vi.importActual<typeof import('../../turn')>('../../turn');
  return {
    ...(await import('../../../../store/storyHarness')).turnModuleMock(),
    encodeAuthRequiredMessage: actual.encodeAuthRequiredMessage,
    decodeAuthRequiredMessage: actual.decodeAuthRequiredMessage,
    decodeCliTooOldMessage: actual.decodeCliTooOldMessage,
  };
});
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/workflows/workflows', async () =>
  (await import('../../../../store/storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../../../features/plans/plans', async () =>
  (await import('../../../../store/storyHarness')).plansModuleMock(),
);
import { ToastProvider } from '../../../../shared/components/Toast';
import { ownSends } from '../../../../store/slices/agentQueue/ownSends';
import { ChatView } from './index';

const VIEW_PX = 600;
const CONTENT_PX = 3000;
const BOTTOM_PX = CONTENT_PX - VIEW_PX;
const READ_PX = 2100;
const GESTURE_DONE_MS = 400;

type Layout = {
  scrollTop: number;
  writes: number;
};

type Turn = {
  readonly ask: string;
  readonly answer: string;
  readonly minute: number;
};

type TurnParams = {
  readonly turn: Turn;
  readonly runId: ProviderRunId;
};

type ViewportParams = {
  readonly layout: Layout;
};

type MountParams = {
  readonly events: ReadonlyArray<TurnEvent>;
};

type EventsParams = {
  readonly events: ReadonlyArray<TurnEvent>;
};

type ScrollParams = {
  readonly viewport: HTMLElement;
  readonly layout: Layout;
  readonly top: number;
};

type Counter = { count: number };

type Mounted = {
  readonly viewport: HTMLElement;
  readonly layout: Layout;
  readonly commits: Counter;
  readonly rows: Counter;
};

type Fiber = {
  readonly type: unknown;
  readonly flags: number;
  readonly alternate: Fiber | null;
  readonly child: Fiber | null;
  readonly sibling: Fiber | null;
};

type HostRoot = {
  readonly stateNode: { readonly current: Fiber };
};

type FiberParams = {
  readonly fiber: Fiber | null;
};

type ContainerParams = {
  readonly container: HTMLElement;
};

type SentParams = {
  readonly text: string;
  readonly extra: Partial<Extract<TurnEvent, { kind: 'user_text' }>>;
};

type MinuteParams = {
  readonly minute: number;
};

type TurnsParams = {
  readonly turns: ReadonlyArray<Turn>;
};

const PERFORMED_WORK = 1;
const ROW_COMPONENTS: ReadonlySet<string> = new Set(['TranscriptCardImpl', 'AssistantText']);
const PAGE_EVENTS = 50;

const isRowRender = ({ fiber }: FiberParams): boolean => {
  if (fiber === null || typeof fiber.type !== 'function') {
    return false;
  }
  if (!ROW_COMPONENTS.has(fiber.type.name)) {
    return false;
  }
  return fiber.alternate === null || (fiber.flags & PERFORMED_WORK) !== 0;
};

const rowRendersIn = ({ fiber }: FiberParams): number => {
  if (fiber === null) {
    return 0;
  }
  const own = isRowRender({ fiber }) ? 1 : 0;
  const isUntouched = fiber.alternate !== null && fiber.alternate.child === fiber.child;
  const below = isUntouched ? 0 : rowRendersIn({ fiber: fiber.child });
  return own + below + rowRendersIn({ fiber: fiber.sibling });
};

const currentFiberOf = ({ container }: ContainerParams): Fiber | null => {
  const key = Object.keys(container).find((name) => name.startsWith('__reactContainer$'));
  if (key === undefined) {
    return null;
  }
  const hostRoot: HostRoot = Reflect.get(container, key);
  return hostRoot.stateNode.current;
};

const atOf = ({ minute }: MinuteParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: `2026-03-04T09:${String(minute).padStart(2, '0')}:00.000Z` });

const turnEvents = ({ turn, runId }: TurnParams): ReadonlyArray<TurnEvent> => [
  { kind: 'user_text', runId, text: turn.ask, at: atOf({ minute: turn.minute }) },
  {
    kind: 'assistant_text',
    runId,
    delta: turn.answer,
    at: atOf({ minute: turn.minute + 1 }),
  },
  { kind: 'done', runId, at: atOf({ minute: turn.minute + 2 }) },
];

const OLDER: ReadonlyArray<Turn> = [
  { ask: 'Read the ledger-core retry policy', answer: 'It retries three times.', minute: 0 },
  { ask: 'Check notify-relay for the same bug', answer: 'notify-relay is clean.', minute: 3 },
];

const LATEST: ReadonlyArray<Turn> = [
  { ask: 'Rebase payments-api onto main', answer: 'Rebased with no conflicts.', minute: 6 },
  { ask: 'Is it pushed?', answer: 'Pushed to the Harborline remote.', minute: 9 },
];

let useAppStore: StoryStore;
let session: Session;
let agentId: AgentId;

const sentNow = ({ text, extra }: SentParams): TurnEvent => ({
  kind: 'user_text',
  runId: nextProviderRunId(),
  text,
  at: brandId<IsoDateTime>({ value: new Date(Date.now() + 1000).toISOString() }),
  ...extra,
});

const eventsOf = ({ turns }: TurnsParams): ReadonlyArray<TurnEvent> =>
  turns.flatMap((turn) => turnEvents({ turn, runId: nextProviderRunId() }));

const fakeViewport = ({ layout }: ViewportParams): HTMLElement => {
  const content = document.querySelector('[data-scroll-content]');
  const viewport = content?.closest<HTMLElement>('.overflow-y-auto') ?? null;
  if (viewport === null) {
    throw new Error('no transcript scroller');
  }
  Object.defineProperty(viewport, 'scrollHeight', { configurable: true, get: () => CONTENT_PX });
  Object.defineProperty(viewport, 'clientHeight', { configurable: true, get: () => VIEW_PX });
  Object.defineProperty(viewport, 'scrollTop', {
    configurable: true,
    get: () => layout.scrollTop,
    set: (value: number) => {
      layout.writes += 1;
      layout.scrollTop = Math.max(0, Math.min(value, BOTTOM_PX));
    },
  });
  return viewport;
};

const setTranscript = ({ events }: EventsParams) => {
  act(() => {
    useAppStore.setState((state) => ({
      transcripts: { ...state.transcripts, [agentId]: events },
    }));
  });
};

const mount = ({ events }: MountParams): Mounted => {
  setTranscript({ events });
  const commits: Counter = { count: 0 };
  const rows: Counter = { count: 0 };
  const container = document.body.appendChild(document.createElement('div'));
  render(
    <ToastProvider>
      <Profiler
        id="chat"
        onRender={() => {
          commits.count += 1;
          rows.count += rowRendersIn({ fiber: currentFiberOf({ container }) });
        }}
      >
        <ChatView session={session} agentId={agentId} hasComposer={false} mode="conversation" />
      </Profiler>
    </ToastProvider>,
    { container },
  );
  const layout: Layout = { scrollTop: 0, writes: 0 };
  const viewport = fakeViewport({ layout });
  layout.scrollTop = BOTTOM_PX;
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  return { viewport, layout, commits, rows };
};

const userScroll = ({ viewport, layout, top }: ScrollParams) => {
  act(() => {
    viewport.dispatchEvent(
      new WheelEvent('wheel', { deltaY: top - layout.scrollTop, bubbles: true }),
    );
    layout.scrollTop = top;
    viewport.dispatchEvent(new Event('scroll'));
  });
};

const endGesture = () => {
  act(() => {
    vi.advanceTimersByTime(GESTURE_DONE_MS);
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  agentId = nextAgentId();
  session = aSession({ goal: 'Ship the payments-api rebase' });
  useAppStore.setState({
    sessions: [session],
    selectedAgentId: { [session.id]: agentId },
    sessionPhaseRuns: {
      [session.id]: [anAgent({ id: agentId, sessionId: session.id, status: 'completed' })],
    },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ChatView scroll', () => {
  it('keeps a reader who scrolled up in place when the idle transcript is read again', () => {
    const { viewport, layout } = mount({ events: eventsOf({ turns: LATEST }) });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const writes = layout.writes;

    setTranscript({ events: eventsOf({ turns: LATEST }) });
    endGesture();
    setTranscript({ events: [...eventsOf({ turns: OLDER }), ...eventsOf({ turns: LATEST })] });
    endGesture();

    expect(layout.scrollTop).toBe(READ_PX);
    expect(layout.writes).toBe(writes);
  });

  it('keeps a reader who scrolled up in place while a reply streams in and its turn is read back', () => {
    const latest = eventsOf({ turns: LATEST });
    const { viewport, layout } = mount({ events: latest });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const runId = nextProviderRunId();
    const streamed: ReadonlyArray<TurnEvent> = [
      ...latest,
      { kind: 'assistant_text', runId, delta: 'Opening the Northwind', at: atOf({ minute: 12 }) },
      { kind: 'assistant_text', runId, delta: ' pull request now.', at: atOf({ minute: 12 }) },
    ];

    setTranscript({ events: streamed });
    endGesture();
    setTranscript({ events: [...eventsOf({ turns: OLDER }), ...streamed] });
    endGesture();

    expect(layout.scrollTop).toBe(READ_PX);
  });

  it('never re-renders a transcript row while the reader scrolls', () => {
    const { viewport, layout, rows } = mount({
      events: eventsOf({ turns: [...OLDER, ...LATEST] }),
    });
    const before = rows.count;

    for (const top of [2350, 2200, 1900, 1500, 1100, 700, 300, 20, 0, 400]) {
      userScroll({ viewport, layout, top });
    }
    endGesture();

    expect(before).toBeGreaterThan(0);
    expect(rows.count).toBe(before);
  });

  it('commits nothing while the reader scrolls up to the first message', () => {
    const { viewport, layout, commits } = mount({
      events: eventsOf({ turns: [...OLDER, ...LATEST] }),
    });
    userScroll({ viewport, layout, top: 1800 });
    endGesture();
    const before = commits.count;

    for (const top of [1400, 1000, 600, 200, 20, 0]) {
      userScroll({ viewport, layout, top });
    }
    endGesture();

    expect(commits.count).toBe(before);
  });

  it('moves a reader who scrolled up to the message they send from this window', async () => {
    const latest = eventsOf({ turns: LATEST });
    const { viewport, layout } = mount({ events: latest });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const text = 'Tag the Acme release';

    await act(async () => {
      await useAppStore.getState().sendAgentMessage({
        sessionId: session.id,
        turn: { id: 'turn-acme', agentId, content: text, attachments: [], override: undefined },
      });
    });
    setTranscript({ events: [...latest, sentNow({ text, extra: {} })] });
    endGesture();

    expect(layout.scrollTop).not.toBe(READ_PX);
  });

  it('moves a reader who scrolled up to a queued message they send now', async () => {
    const latest = eventsOf({ turns: LATEST });
    const { viewport, layout } = mount({ events: latest });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const text = 'Ship the Northwind fix first';

    await act(async () => {
      await useAppStore.getState().enqueueAgentMessage({
        turn: {
          id: 'turn-northwind',
          agentId,
          content: text,
          attachments: [],
          override: undefined,
        },
      });
      await useAppStore
        .getState()
        .sendQueuedNow({ sessionId: session.id, agentId, itemId: 'turn-northwind' });
    });
    setTranscript({ events: [...latest, sentNow({ text, extra: { sentVia: 'interrupt' } })] });
    endGesture();

    expect(layout.scrollTop).not.toBe(READ_PX);
  });

  it('keeps a reader who scrolled up in place when their send did not start and a handoff arrives', async () => {
    const latest = eventsOf({ turns: LATEST });
    const { viewport, layout } = mount({ events: latest });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const sendTurn = useAppStore.getState().sendTurn;
    useAppStore.setState({ sendTurn: async () => ({ blockedOverBudget: false }) });

    await act(async () => {
      await useAppStore.getState().sendAgentMessage({
        sessionId: session.id,
        turn: {
          id: 'turn-harborline',
          agentId,
          content: 'Pause the Harborline deploy',
          attachments: [],
          override: undefined,
        },
      });
    });
    useAppStore.setState({ sendTurn });
    setTranscript({
      events: [
        ...latest,
        sentNow({ text: 'Harborline review is yours now', extra: { handoffId: nextAgentId() } }),
      ],
    });
    endGesture();

    expect(layout.scrollTop).toBe(READ_PX);
  });

  it('keeps a reader who scrolled up in place when a handoff arrives', () => {
    const latest = eventsOf({ turns: LATEST });
    const { viewport, layout } = mount({ events: latest });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const writes = layout.writes;

    setTranscript({
      events: [
        ...latest,
        sentNow({ text: 'Cascadia review is yours now', extra: { handoffId: nextAgentId() } }),
      ],
    });
    endGesture();

    expect(layout.scrollTop).toBe(READ_PX);
    expect(layout.writes).toBe(writes);
  });

  it('keeps a reader who scrolled up in place when a queued message is delivered', () => {
    const latest = eventsOf({ turns: LATEST });
    const { viewport, layout } = mount({ events: latest });
    userScroll({ viewport, layout, top: READ_PX });
    endGesture();
    const writes = layout.writes;

    setTranscript({
      events: [
        ...latest,
        sentNow({
          text: 'Then bump notify-relay',
          extra: { sentVia: 'queued', deliveryId: 'queue:notify-relay' },
        }),
      ],
    });
    endGesture();

    expect(layout.scrollTop).toBe(READ_PX);
    expect(layout.writes).toBe(writes);
  });

  it('keeps every row of the first page mounted when the full transcript is read', () => {
    const turns: ReadonlyArray<Turn> = Array.from({ length: 18 }, (_, step) => ({
      ask: `Check Northwind build ${step}`,
      answer: `Build ${step} is green.`,
      minute: step * 3,
    }));
    const full = eventsOf({ turns });
    const { viewport } = mount({ events: full.slice(-PAGE_EVENTS) });
    const before = Array.from(viewport.querySelectorAll('li')).slice(-10);

    setTranscript({ events: full });
    endGesture();
    const after = Array.from(viewport.querySelectorAll('li')).slice(-10);

    expect(before.length).toBe(10);
    after.forEach((row, place) => {
      expect(row).toBe(before[place]);
    });
  });
});
