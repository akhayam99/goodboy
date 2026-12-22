vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock({}));
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type ChatId,
  type ChatSummary,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const CHAT = brandId<ChatId>({ value: 'chat-webhooks' });
const AT = brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' });

const chatOf = (): ChatSummary => ({
  id: CHAT,
  workspaceId: NORTHWIND,
  title: 'Webhook retries',
  provider: 'anthropic',
  model: 'default',
  effort: null,
  pinnedAt: null,
  archivedAt: null,
  lastActivityAt: AT,
  createdAt: AT,
  updatedAt: AT,
  preview: null,
  modelsUsed: [],
  messageCount: 2,
});

type RunParams = {
  readonly step: PlanInputStep;
};

type PatchParams = {
  readonly patch: Partial<ChatSummary>;
};

const kitOf = () => {
  const kit = voiceTestKit({ store });
  return { ...kit, ports: { ...kit.ports, commands: [...commandMap, ...kit.ports.commands] } };
};

const runStep = async ({ step }: RunParams) => {
  const kit = kitOf();
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], kit };
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const stepNow = () => store.getState().voicePlan?.steps[0];

const chatNow = (): ChatSummary | undefined => store.getState().chatsByWorkspace[NORTHWIND]?.[0];

const patchChat = ({ patch }: PatchParams) => {
  const current = chatNow() ?? chatOf();
  store.setState({ chatsByWorkspace: { [NORTHWIND]: [{ ...current, ...patch }] } });
};

type UndoParams = {
  readonly kit: ReturnType<typeof kitOf>;
};

const undoLast = async ({ kit }: UndoParams) =>
  store.getState().undoHistoryEntry({
    entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
    ports: kit.ports,
  });

let deleted: string[];
let restored: string[];

beforeEach(async () => {
  await resetStoryStore();
  deleted = [];
  restored = [];
  store.setState({
    currentWorkspaceId: NORTHWIND,
    chatsByWorkspace: { [NORTHWIND]: [chatOf()] },
    archivedChatsByWorkspace: {},
    pinChat: async ({ isPinned }) => {
      patchChat({ patch: { pinnedAt: isPinned ? AT : null } });
    },
    renameChat: async ({ title }) => {
      patchChat({ patch: { title } });
    },
    deleteChats: async ({ chatIds }) => {
      deleted.push(...chatIds);
    },
    archiveChats: async ({ workspaceId }) => {
      store.setState({
        chatsByWorkspace: { [workspaceId]: [] },
        archivedChatsByWorkspace: { [workspaceId]: [chatOf()] },
      });
    },
    restoreChats: async ({ workspaceId, chatIds }) => {
      restored.push(...chatIds);
      store.setState({
        chatsByWorkspace: { [workspaceId]: [chatOf()] },
        archivedChatsByWorkspace: { [workspaceId]: [] },
      });
    },
  });
});

describe('chat.delete', () => {
  const deleteStep: PlanInputStep = { commandId: 'chat.delete', args: { chat: CHAT } };

  it('asks before deleting, deletes nothing before yes, then deletes the named chat', async () => {
    const { step } = await runStep({ step: deleteStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Delete the chat Webhook retries');
    expect(deleted).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(deleted).toEqual([CHAT]);
  });

  it('deletes nothing when the plan is cancelled', async () => {
    await runStep({ step: deleteStep });

    await store.getState().cancelPlan({ planId: planId() });

    expect(deleted).toEqual([]);
  });

  it('fails in plain words and asks again on retry when the delete did not land', async () => {
    store.setState({
      deleteChats: async () => {
        throw new Error('The chat could not be deleted.');
      },
    });
    await runStep({ step: deleteStep });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.status).toBe('failed');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.pending?.kind).toBe('confirm');
  });
});

describe('chat.archive', () => {
  it('archives the named chat at once and undoes it by restoring the same chat', async () => {
    const { kit } = await runStep({ step: { commandId: 'chat.archive', args: { chat: CHAT } } });

    expect(stepNow()?.status).toBe('done');
    expect(store.getState().archivedChatsByWorkspace[NORTHWIND]?.[0]?.id).toBe(CHAT);

    const isUndone = await undoLast({ kit });

    expect(isUndone).toBe(true);
    expect(restored).toEqual([CHAT]);
  });
});

describe('chat.pin', () => {
  it('pins the named chat and undoes it through chat.unpin', async () => {
    const { kit } = await runStep({ step: { commandId: 'chat.pin', args: { chat: CHAT } } });

    expect(chatNow()?.pinnedAt).toBe(AT);

    await undoLast({ kit });

    expect(chatNow()?.pinnedAt).toBeNull();
  });

  it('refuses in plain words when the chat is already pinned', async () => {
    patchChat({ patch: { pinnedAt: AT } });

    await runStep({ step: { commandId: 'chat.pin', args: { chat: CHAT } } });

    expect(stepNow()?.status).toBe('failed');
  });
});

describe('chat.rename', () => {
  it('renames the named chat and undoes it back to the old name', async () => {
    const { kit } = await runStep({
      step: { commandId: 'chat.rename', args: { chat: CHAT, title: 'Webhook ideas' } },
    });

    expect(chatNow()?.title).toBe('Webhook ideas');

    await undoLast({ kit });

    expect(chatNow()?.title).toBe('Webhook retries');
  });

  it('leaves the name as it was when the rename fails', async () => {
    store.setState({
      renameChat: async () => {
        throw new Error('The chat kept its name.');
      },
    });

    await runStep({
      step: { commandId: 'chat.rename', args: { chat: CHAT, title: 'Webhook ideas' } },
    });

    expect(stepNow()?.status).toBe('failed');
    expect(chatNow()?.title).toBe('Webhook retries');
  });
});

describe('chat.send', () => {
  it('shows the chat and the text, sends nothing before the yes, then sends to that chat', async () => {
    const submitChatMessage = vi.fn(async () => true);
    store.setState({ submitChatMessage });

    const { step } = await runStep({
      step: { commandId: 'chat.send', args: { chat: CHAT, text: ' how is the webhook set up ' } },
    });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Send to Webhook retries: how is the webhook set up',
    );
    expect(submitChatMessage).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(submitChatMessage).toHaveBeenCalledWith({
      chatId: CHAT,
      content: 'how is the webhook set up',
      attachments: [],
    });
    expect(stepNow()?.status).toBe('done');
  });

  it('with no chat named, makes one in the named workspace and asks there', async () => {
    const NEW_CHAT = brandId<ChatId>({ value: 'chat-new' });
    const createChat = vi.fn(async () => NEW_CHAT);
    const submitChatMessage = vi.fn(async () => true);
    store.setState({ createChat, submitChatMessage });

    await runStep({
      step: { commandId: 'chat.send', args: { workspace: NORTHWIND, text: 'webhook setup?' } },
    });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(createChat).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: NORTHWIND }));
    expect(submitChatMessage).toHaveBeenCalledWith({
      chatId: NEW_CHAT,
      content: 'webhook setup?',
      attachments: [],
    });
  });

  it('a cancel sends nothing', async () => {
    const submitChatMessage = vi.fn(async () => true);
    store.setState({ submitChatMessage });
    await runStep({ step: { commandId: 'chat.send', args: { chat: CHAT, text: 'hi' } } });

    await store.getState().cancelPlan({ planId: planId() });

    expect(submitChatMessage).not.toHaveBeenCalled();
  });

  it('says it was not sent when the send fails, and a retry asks again and sends', async () => {
    const submitChatMessage = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    store.setState({ submitChatMessage });
    await runStep({ step: { commandId: 'chat.send', args: { chat: CHAT, text: 'hi' } } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.reason).toBe('The message was not sent.');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });
    expect(stepNow()?.pending?.kind).toBe('confirm');
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(submitChatMessage).toHaveBeenCalledTimes(2);
    expect(stepNow()?.status).toBe('done');
  });
});
