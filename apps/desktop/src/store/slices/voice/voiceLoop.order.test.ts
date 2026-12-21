vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type ProviderParams = {
  readonly id: ProviderId;
};

const connected = ({ id }: ProviderParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

const ANSWER = JSON.stringify({
  calls: [{ tool: 'say', args: { text: 'Nothing is waiting.' } }],
  final: true,
});

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  const fx = northwindFixture();
  store.setState(fx.state);
  store.setState({
    currentSessionId: null,
    providers: [connected({ id: 'anthropic' }), connected({ id: 'codex' })],
    workspaceOverrides: {
      [fx.workspace.id]: {
        ...EMPTY_OVERRIDES,
        providerPool: [
          { id: 'codex', state: 'on' },
          { id: 'anthropic', state: 'on' },
        ],
      },
    },
  });
  kit = voiceTestKit({ store, names: {} });
});

describe('the voice model order', () => {
  it('asks the first provider of the workspace order when no session is open', async () => {
    model.say({ text: ANSWER });

    await store.getState().submitUtterance({
      text: 'what are you waiting for',
      language: 'en',
      source: 'typed',
      ports: kit.ports,
    });

    expect(model.prompts[0]?.providerId).toBe('codex');
  });

  it('lists the workspace watches for a phrase said with no session open', async () => {
    const workspaceId = store.getState().currentWorkspaceId;
    if (workspaceId === null) {
      throw new Error('fixture has no workspace');
    }
    store.setState({
      voiceWatches: {
        'w-1': {
          id: 'w-1',
          turnId: 'turn-w-1',
          workspaceId,
          condition: {
            kind: 'agentFinished',
            ref: { kind: 'agent', id: 'agent-1', label: 'Planner' },
            expectedSha: null,
          },
          thenStep: null,
          state: 'waiting',
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          createdAt: new Date().toISOString(),
        },
      },
    });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'look.watches', args: {} }] }) });
    model.say({ text: ANSWER });

    await store.getState().submitUtterance({
      text: 'what are you waiting for',
      language: 'en',
      source: 'typed',
      ports: kit.ports,
    });

    expect(model.prompts[1]?.userMessage).toContain('"count":1');
  });
});
