// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { ActionEnv } from '../types';
import { VOICE_CHAT_KIND } from './voiceChat';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const env: ActionEnv = {
  getState: () => store.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'overflow',
  anchorKey: null,
  viewing: null,
};

const actionOf = ({ id }: { readonly id: string }) => {
  const action = VOICE_CHAT_KIND.actions.find((candidate) => candidate.id === id);
  if (action === undefined) {
    throw new Error(id);
  }
  return action;
};

describe('the voice chat kind', () => {
  it('offers New topic only with a workspace and a topic, and Clear with a workspace', () => {
    const newTopic = actionOf({ id: 'voice.newTopic' });
    const clear = actionOf({ id: 'voice.clear' });
    expect(newTopic.when({ facts: { workspaceId: NORTHWIND, hasTopic: true } })).toBe(true);
    expect(newTopic.when({ facts: { workspaceId: NORTHWIND, hasTopic: false } })).toBe(false);
    expect(newTopic.when({ facts: { workspaceId: null, hasTopic: true } })).toBe(false);
    expect(clear.when({ facts: { workspaceId: NORTHWIND, hasTopic: false } })).toBe(true);
    expect(clear.when({ facts: { workspaceId: null, hasTopic: false } })).toBe(false);
  });

  it('keeps the destructive confirm of Clear conversation', () => {
    const confirm = actionOf({ id: 'voice.clear' }).confirm?.({
      facts: { workspaceId: NORTHWIND, hasTopic: false },
    });
    expect(confirm).toMatchObject({
      title: 'Clear conversation',
      description: 'Deletes every phrase of this workspace.',
      role: 'danger',
    });
  });

  it.each([
    ['voice.newTopic', "Couldn't start a new topic"],
    ['voice.clear', "Couldn't clear the conversation"],
  ])('%s reports its own failure title when the task throws', async (id, title) => {
    const failing = vi.fn(async () => {
      throw new Error('db locked');
    });
    const reportError = vi.fn(async () => undefined);
    store.setState({ startVoiceTopic: failing, clearVoiceTurns: failing, reportError });

    await actionOf({ id }).run({
      facts: { workspaceId: NORTHWIND, hasTopic: true },
      env,
      choice: null,
    });

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title, workspaceId: NORTHWIND }),
    );
  });
});
