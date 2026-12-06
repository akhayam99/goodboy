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

const bodyRenders = vi.hoisted(() => ({ count: 0 }));
const viewRenders = vi.hoisted(() => ({ count: 0 }));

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
  }),
);
vi.mock('../../../../features/chat/turn', async () => {
  const actual = await vi.importActual<typeof import('../../turn')>('../../turn');
  return {
    ...(await import('../../../../store/storyHarness')).turnModuleMock(),
    encodeAuthRequiredMessage: actual.encodeAuthRequiredMessage,
    decodeAuthRequiredMessage: actual.decodeAuthRequiredMessage,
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
vi.mock('../TranscriptCards/AssistantText', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../TranscriptCards/AssistantText')>();
  const { createElement } = await import('react');
  return {
    AssistantText: (props: Parameters<typeof actual.AssistantText>[0]) => {
      bodyRenders.count += 1;
      return createElement(actual.AssistantText, props);
    },
  };
});

vi.mock('./useTranscriptLoad', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./useTranscriptLoad')>();
  return {
    useTranscriptLoad: (params: Parameters<typeof actual.useTranscriptLoad>[0]) => {
      viewRenders.count += 1;
      return actual.useTranscriptLoad(params);
    },
  };
});

import { ToastProvider } from '../../../../shared/components/Toast';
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

type Mounted = {
  readonly viewport: HTMLElement;
  readonly layout: Layout;
  readonly commits: { count: number };
};

type MinuteParams = {
  readonly minute: number;
};

type TurnsParams = {
  readonly turns: ReadonlyArray<Turn>;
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
  const commits = { count: 0 };
  render(
    <ToastProvider>
      <Profiler
        id="chat"
        onRender={() => {
          commits.count += 1;
        }}
      >
        <ChatView session={session} agentId={agentId} hasComposer={false} mode="conversation" />
      </Profiler>
    </ToastProvider>,
  );
  const layout: Layout = { scrollTop: 0, writes: 0 };
  const viewport = fakeViewport({ layout });
  layout.scrollTop = BOTTOM_PX;
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  return { viewport, layout, commits };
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
  bodyRenders.count = 0;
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
    const { viewport, layout } = mount({ events: eventsOf({ turns: [...OLDER, ...LATEST] }) });
    const before = bodyRenders.count;

    for (const top of [2350, 2200, 1900, 1500, 1100, 700, 300, 20, 0, 400]) {
      userScroll({ viewport, layout, top });
    }
    endGesture();

    expect(before).toBeGreaterThan(0);
    expect(bodyRenders.count).toBe(before);
  });

  it('sets no state while the reader scrolls up to the first message', () => {
    const { viewport, layout, commits } = mount({
      events: eventsOf({ turns: [...OLDER, ...LATEST] }),
    });
    userScroll({ viewport, layout, top: 1800 });
    endGesture();
    const before = commits.count;
    const rendersBefore = viewRenders.count;

    for (const top of [1400, 1000, 600, 200, 20, 0]) {
      userScroll({ viewport, layout, top });
    }
    endGesture();

    expect(commits.count).toBe(before);
    expect(viewRenders.count).toBe(rendersBefore);
  });
});
