import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { listAgentQueuedMessages } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import {
  importStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { createFolderTurnKit } from '../turn/folderLease/testing/createFolderTurnKit';
import { summarizerQueues } from '../turn/turnHelpers';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);

let useAppStore: StoryStore;
let kit: ReturnType<typeof createFolderTurnKit>;

beforeAll(async () => {
  useAppStore = await importStore();
  kit = createFolderTurnKit({ useAppStore });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await kit.reset();
});

afterEach(async () => {
  vi.useRealTimers();
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

const CLOSED = 'The app closed while this waited for harborline.';
const TEXT = 'Add the price of each boat';

type AgentParams = { readonly agentId: AgentId };

const savedOf = async ({ agentId }: AgentParams) =>
  (await listAgentQueuedMessages(storySqlite(), [agentId])).map((row) => ({
    content: row.content,
    holdReason: row.holdReason,
  }));

const queueOf = ({ agentId }: AgentParams) => useAppStore.getState().agentQueue[agentId] ?? [];

const messageTo = ({ agentId }: AgentParams) => ({
  id: 'row-boats',
  agentId,
  content: TEXT,
  attachments: [],
  override: undefined,
});

describe('the message of a turn that waits for a folder', () => {
  it('after a restart it waits for the person', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const sending = useAppStore
      .getState()
      .sendAgentMessage({ sessionId: agent.sessionId, turn: messageTo(agent) });
    await vi.waitFor(async () =>
      expect(await savedOf(agent)).toEqual([{ content: TEXT, holdReason: CLOSED }]),
    );

    useAppStore.setState({ agentQueue: {} });
    await useAppStore.getState().loadAgentQueues(agent.sessionId);
    await useAppStore.getState().drainSessionQueues({ sessionId: agent.sessionId });

    expect(queueOf(agent)).toEqual([
      expect.objectContaining({ status: 'queued', hold: { reason: CLOSED } }),
    ]);
    expect(storySpies.runTurn).not.toHaveBeenCalled();

    kit.freeFolder();
    await sending;
  });

  it('starts by itself when the folder is free, and leaves no row behind', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const sending = useAppStore
      .getState()
      .sendAgentMessage({ sessionId: agent.sessionId, turn: messageTo(agent) });
    await kit.untilWaiting(agent);
    kit.freeFolder();

    expect((await sending).isDelivered).toBe(true);
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    expect(await savedOf(agent)).toEqual([]);
  });

  it('the first message of an agent is kept', async () => {
    const first = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const agentId = await useAppStore
      .getState()
      .spawnAgent(first.sessionId, { kindOverride: 'generic', initialPrompt: TEXT });
    await vi.waitFor(async () => {
      const [row] = await savedOf({ agentId });
      expect(row?.content).toContain(TEXT);
      expect(row?.holdReason).toBe(CLOSED);
    });

    kit.freeFolder();

    await vi.waitFor(() => expect(storySpies.runTurn).toHaveBeenCalledOnce());
    await vi.waitFor(async () => expect(await savedOf({ agentId })).toEqual([]));
    expect(queueOf({ agentId })).toEqual([]);
  });

  it('keeps the first message of an agent whose wait was cancelled', async () => {
    const first = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const agentId = await useAppStore
      .getState()
      .spawnAgent(first.sessionId, { kindOverride: 'generic', initialPrompt: TEXT });
    await kit.untilWaiting({ agentId });

    useAppStore.getState().cancelWriterWait({ agentId });

    await vi.waitFor(() =>
      expect(queueOf({ agentId })).toEqual([
        expect.objectContaining({
          status: 'queued',
          hold: { reason: 'The agent did not start. Your message is safe here.' },
        }),
      ]),
    );
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });

  it('is not sent when its row cannot be saved, and leaves the line', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    await storySqlite().execute(
      `CREATE TRIGGER refuse_wait BEFORE UPDATE ON agent_queued_messages
       BEGIN SELECT RAISE(ABORT, 'disk is full'); END`,
    );
    await storySqlite().execute(
      `CREATE TRIGGER refuse_wait_row BEFORE INSERT ON agent_queued_messages
       WHEN json_extract(NEW.override_json, '$.queueState.holdReason') IS NOT NULL
       BEGIN SELECT RAISE(ABORT, 'disk is full'); END`,
    );

    const delivery = await useAppStore
      .getState()
      .sendAgentMessage({ sessionId: agent.sessionId, turn: messageTo(agent) });

    expect(delivery.isDelivered).toBe(false);
    expect(queueOf(agent)[0]?.hold?.reason).toBe(
      "The message couldn't be saved, so it was not sent.",
    );
    expect(kit.cancelled).toEqual([{ paths: [kit.root], holder: agent.agentId }]);
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    await storySqlite().execute('DROP TRIGGER refuse_wait');
    await storySqlite().execute('DROP TRIGGER refuse_wait_row');
  });

  it('Cancel says so, so the composer can take the message back', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const sending = useAppStore
      .getState()
      .sendAgentMessage({ sessionId: agent.sessionId, turn: messageTo(agent) });
    await kit.untilWaiting(agent);

    useAppStore.getState().cancelWriterWait({ agentId: agent.agentId });

    expect(await sending).toEqual({ isDelivered: false, failure: null, isWaitCancelled: true });
  });
});
