// @vitest-environment node
import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { EMPTY_OVERRIDES, aSession, aWorkspace } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { voiceModelOf } from './voiceModelOf';

const WORKSPACE = aWorkspace({ name: 'Northwind' });
const OTHER = aWorkspace({ name: 'Cascadia' });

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

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    settings: {},
    sessions: [],
    providerLimits: {},
    workspaces: [WORKSPACE, OTHER],
    currentSessionId: null,
    providers: [connected({ id: 'anthropic' }), connected({ id: 'codex' })],
    workspaceOverrides: {
      [WORKSPACE.id]: {
        ...EMPTY_OVERRIDES,
        providerPool: [
          { id: 'codex', state: 'on' },
          { id: 'anthropic', state: 'on' },
        ],
      },
      [OTHER.id]: {
        ...EMPTY_OVERRIDES,
        providerPool: [
          { id: 'anthropic', state: 'on' },
          { id: 'codex', state: 'on' },
        ],
      },
    },
  });
});

describe('voiceModelOf', () => {
  it('follows the order of the phrase workspace with no session open', () => {
    expect(
      voiceModelOf({ state: store.getState(), sessionId: null, workspaceId: WORKSPACE.id })
        .providerId,
    ).toBe('codex');
  });

  it('follows the order of the open session workspace before the phrase workspace', () => {
    const session = aSession({ workspaceId: OTHER.id });
    store.setState({ sessions: [session] });

    expect(
      voiceModelOf({ state: store.getState(), sessionId: session.id, workspaceId: WORKSPACE.id })
        .providerId,
    ).toBe('anthropic');
  });
});
