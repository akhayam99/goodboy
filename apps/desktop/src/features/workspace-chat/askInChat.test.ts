// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../store/storyHarness')).dbModuleMock({
    insertChat: async () => undefined,
    setChatModel: async () => undefined,
  }),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type IsoDateTime, type ProviderId, type ProviderLimits } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { chatDefaultModelKey } from './chatDefaultModelSetting';
import { askInChat } from './askInChat';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const KEY = chatDefaultModelKey({ workspaceId: workspace.id });

type ProviderParams = {
  readonly id: ProviderId;
};

const providerInfo = ({ id }: ProviderParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected',
  version: '2.1.321',
  identity: 'mara.quint@harborline.dev',
  label: id,
  error: null,
  docsUrl: '',
});

type LimitParams = {
  readonly id: 'anthropic' | 'codex';
};

const reached = ({ id }: LimitParams): ProviderLimits => ({
  providerId: id,
  plan: null,
  status: 'reached',
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status: 'reached',
      usedFraction: 1,
      resetsAt: brandId<IsoDateTime>({ value: new Date(Date.now() + 3 * 3_600_000).toISOString() }),
    },
  ],
  observedAt: brandId<IsoDateTime>({ value: new Date(Date.now() - 600_000).toISOString() }),
});

let useAppStore: StoryStore;

const chatsOfWorkspace = () => useAppStore.getState().chatsByWorkspace[workspace.id] ?? [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    providers: [providerInfo({ id: 'anthropic' }), providerInfo({ id: 'codex' })],
    sendChatMessage: vi.fn(async () => true),
  });
});

describe('askInChat', () => {
  it('opens a chat on the automatic model when no default is saved, and sends the question', async () => {
    await askInChat({ question: 'where is auth?' });

    const [chat] = chatsOfWorkspace();
    expect(chatsOfWorkspace()).toHaveLength(1);
    expect(chat?.provider).toBe('anthropic');
    expect(useAppStore.getState().sendChatMessage).toHaveBeenCalledWith({
      chatId: chat?.id,
      content: 'where is auth?',
    });
  });

  it('opens the chat on the saved default model', async () => {
    useAppStore.setState({
      settings: {
        [KEY]: JSON.stringify({ provider: 'codex', model: 'gpt-5.6-sol', effort: 'high' }),
      },
    });

    await askInChat({ question: 'where is auth?' });

    const [chat] = chatsOfWorkspace();
    expect(chat?.provider).toBe('codex');
    expect(chat?.model).toBe('gpt-5.6-sol');
    expect(chat?.effort).toBe('high');
  });

  it('still opens the chat when the saved default cannot be read', async () => {
    useAppStore.setState({
      loadSetting: vi.fn(async () => {
        throw new Error('db locked');
      }),
    });

    await askInChat({ question: 'where is auth?' });

    expect(chatsOfWorkspace()).toHaveLength(1);
    expect(chatsOfWorkspace()[0]?.provider).toBe('anthropic');
  });

  it('opens the chat on Cursor when Claude and Codex are both at their limit', async () => {
    useAppStore.setState({
      providers: [
        providerInfo({ id: 'anthropic' }),
        providerInfo({ id: 'codex' }),
        providerInfo({ id: 'cursor' }),
      ],
      providerLimits: { anthropic: reached({ id: 'anthropic' }), codex: reached({ id: 'codex' }) },
    });

    await askInChat({ question: 'where is auth?' });

    expect(chatsOfWorkspace()[0]?.provider).toBe('cursor');
  });

  it('keeps the saved default even when its provider is at its limit', async () => {
    useAppStore.setState({
      providers: [providerInfo({ id: 'anthropic' }), providerInfo({ id: 'cursor' })],
      providerLimits: { anthropic: reached({ id: 'anthropic' }) },
      settings: {
        [KEY]: JSON.stringify({ provider: 'anthropic', model: 'sonnet-5.5', effort: null }),
      },
    });

    await askInChat({ question: 'where is auth?' });

    expect(chatsOfWorkspace()[0]?.provider).toBe('anthropic');
  });

  it('opens nothing for a blank question', async () => {
    await askInChat({ question: '   ' });

    expect(chatsOfWorkspace()).toHaveLength(0);
    expect(useAppStore.getState().sendChatMessage).not.toHaveBeenCalled();
  });
});
