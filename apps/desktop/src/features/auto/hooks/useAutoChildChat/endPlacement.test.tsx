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
vi.mock('../../../chat/components/HandoffChip', () => ({ HandoffChip: () => null }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type Session,
  type IsoDateTime,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { seedStoredTurns } from '../../../../test/seedStoredTurns';
import { flushTurnEvents } from '../../../../store/slices/transcripts/buffer';
import { TranscriptRows } from '../../../chat/components/ChatView/TranscriptRows';
import { conversationRows } from '../../../chat/utils/conversationRows';
import { reduceTranscript } from '../../../chat/utils/transcript-items';
import type { AutoTreeOfAgent } from '../../autoTreeOfAgent';
import { aDelegation, aView, FIXTURE_NOW } from '../../testing/autoViewFixtures';
import { useAutoChildChat } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  const seeded = await seedStoredTurns({ rowCount: 0 });
  session = aSession({ id: seeded.sessionId });
  delegation = {
    ...aDelegation({ key: 'scout', role: 'scout', state: 'running' }),
    childAgentId: seeded.agentId,
  };
  agent = anAgent({ id: seeded.agentId });
});

afterEach(() => {
  cleanup();
});

const SECOND = 1_000;
const T0 = FIXTURE_NOW;
const T_ASK = T0 + 7 * SECOND;
const T_CLICK = T0 + 20 * SECOND;
const ALLOW_TEXT = 'Allow and continue';

let session: Session;
let delegation: AutoDelegation;
let agent: Agent;
const RUN_1 = brandId<ProviderRunId>({ value: 'run-1' });
const RUN_2 = brandId<ProviderRunId>({ value: 'run-2' });
const USAGE = { inputTokens: 10, outputTokens: 5, cachedInputTokens: 0, estimatedCostUsd: 0 };

type AtParams = {
  readonly ms: number;
};

const at = ({ ms }: AtParams) => brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

const firstTurnEvents = (): ReadonlyArray<TurnEvent> => [
  {
    kind: 'user_text',
    runId: RUN_1,
    text: 'Look into the ledger export',
    at: at({ ms: T0 - SECOND }),
  },
  {
    kind: 'user_text',
    runId: RUN_1,
    text: 'work for scout',
    deliveredBy: 'auto',
    at: at({ ms: T0 }),
  },
  {
    kind: 'assistant_text',
    runId: RUN_1,
    delta: 'Pushing the branch.',
    at: at({ ms: T0 + SECOND }),
  },
  { kind: 'usage', runId: RUN_1, usage: USAGE, at: at({ ms: T_ASK }) },
  {
    kind: 'permission_request',
    runId: RUN_1,
    toolUseId: 'tool-1',
    toolName: 'Bash',
    input: { command: 'git push' },
    at: at({ ms: T_ASK }),
  },
];

const secondTurnEvents = (): ReadonlyArray<TurnEvent> => [
  {
    kind: 'permission_decision',
    runId: RUN_1,
    toolUseId: 'tool-1',
    decision: 'allow',
    ruleId: null,
    decidedBy: 'user',
    at: at({ ms: T_CLICK }),
  },
  { kind: 'user_text', runId: RUN_2, text: ALLOW_TEXT, at: at({ ms: T_CLICK + 1 }) },
];

const thirdTurnEvents = (): ReadonlyArray<TurnEvent> => [
  {
    kind: 'assistant_text',
    runId: RUN_2,
    delta: 'Not pushed.',
    at: at({ ms: T_CLICK + 2 * SECOND }),
  },
  { kind: 'usage', runId: RUN_2, usage: USAGE, at: at({ ms: T_CLICK + 3 * SECOND }) },
];

type AppendParams = {
  readonly events: ReadonlyArray<TurnEvent>;
};

const append = ({ events }: AppendParams) => {
  for (const event of events) {
    useAppStore.getState().appendTurnEvent(agent.id, session.id, event);
  }
  flushTurnEvents();
};

type PageProps = {
  readonly state: 'running' | 'settled';
  readonly settledAt: number | null;
};

const Page = ({ state, settledAt }: PageProps) => {
  const events = useAppStore.getState().transcripts[agent.id] ?? [];
  const settled = {
    ...delegation,
    state,
    outcome: state === 'settled' ? ('blocked' as const) : null,
    settledAt,
  };
  const tree: AutoTreeOfAgent = {
    kind: 'child',
    view: aView({ phase: 'waiting', delegations: [settled] }),
    delegation: settled,
  };
  const chat = useAutoChildChat({ session, agent, tree });
  return (
    <ul>
      <TranscriptRows
        rows={conversationRows({ items: reduceTranscript(events), isLive: false })}
        oqByTurnOrdinal={new Map()}
        sessionId={session.id}
        selectedAgentId={agent.id}
        workingDir={null}
        onRefreshAuth={() => undefined}
        onOpenDiff={() => undefined}
        isThinking={false}
        thinkingPhrase="Thinking"
        onRetryRun={() => undefined}
        retryingRunId={null}
        {...(chat.insertions !== undefined && { insertions: chat.insertions })}
      />
    </ul>
  );
};

type PositionParams = {
  readonly container: HTMLElement;
};

const isEndAboveBubble = ({ container }: PositionParams) => {
  const end = container.querySelector('[data-auto-child-end]');
  const bubble = [...container.querySelectorAll('li')].find(
    (li) => li.querySelector('li') === null && (li.textContent ?? '').includes(ALLOW_TEXT),
  );
  expect(end).not.toBeNull();
  expect(bubble).toBeDefined();
  const isEndBefore =
    (end!.compareDocumentPosition(bubble!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  return isEndBefore;
};

describe('child end placement', () => {
  it('keeps the end of an attempt above the message sent after it, whenever the join lands', () => {
    append({ events: firstTurnEvents() });
    const { container, rerender } = render(<Page state="running" settledAt={null} />);
    append({ events: secondTurnEvents() });
    rerender(<Page state="running" settledAt={null} />);
    const isAboveWhileRunning = isEndAboveBubble({ container });

    rerender(<Page state="settled" settledAt={T_CLICK + 3 * SECOND} />);
    const isAboveJoinAfterClick = isEndAboveBubble({ container });

    rerender(<Page state="settled" settledAt={T_CLICK - 500} />);
    const isAboveJoinBeforeClick = isEndAboveBubble({ container });

    append({ events: thirdTurnEvents() });
    rerender(<Page state="settled" settledAt={T_CLICK - 500} />);
    const isAboveAfterTurnTwo = isEndAboveBubble({ container });

    expect([
      isAboveWhileRunning,
      isAboveJoinAfterClick,
      isAboveJoinBeforeClick,
      isAboveAfterTurnTwo,
    ]).toEqual([true, true, true, true]);
  });

  it('draws the end at the tail while nothing follows the delegated run', () => {
    append({ events: firstTurnEvents() });
    const { container } = render(<Page state="settled" settledAt={T_ASK + SECOND} />);

    expect(container.querySelector('[data-auto-child-end]')).not.toBeNull();
  });
});
