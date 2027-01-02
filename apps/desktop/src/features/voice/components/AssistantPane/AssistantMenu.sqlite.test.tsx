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
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listVoiceThreads, saveVoiceThread } from '@goodboy/db/voice-thread';
import { brandId, type VoiceThreadRecord, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { AssistantMenu } from './AssistantMenu';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const CARD = aSession({ goal: 'New appointments card', workspaceId: NORTHWIND });

type ThreadParams = {
  readonly minutesAgo: number;
};

const threadOf = ({ minutesAgo }: ThreadParams): VoiceThreadRecord => {
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  return {
    id: 'thread-appointments',
    workspaceId: NORTHWIND,
    startedAt: at,
    lastAt: at,
    summary: 'Asked about the new appointments card.',
    focus: [
      { kind: 'session', id: CARD.id, label: 'New appointments card' },
      { kind: 'pullRequest', id: 'ledger-core#412', label: 'PR #412' },
      { kind: 'agent', id: 'agent-reviewer', label: 'Reviewer' },
    ],
    turns: [],
  };
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [NORTHWIND],
  );
  store.setState({ sessions: [CARD], currentSessionId: CARD.id, currentWorkspaceId: NORTHWIND });
});

afterEach(() => {
  cleanup();
});

const openMenu = async (): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  await screen.findByRole('menu', { name: 'More actions' });
};

describe('the Fido more actions menu', () => {
  it('starts a new topic from the saved thread and keeps the old one as a row', async () => {
    const seeded = threadOf({ minutesAgo: 2 });
    await saveVoiceThread({ db: storySqlite(), id: seeded.id, change: () => seeded });

    render(<AssistantMenu />);
    await waitFor(() => expect(store.getState().voiceThread?.focus).toHaveLength(3));
    await openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'New topic' }));

    await waitFor(() => expect(store.getState().voiceThread?.focus).toEqual([]));
    const rows = await listVoiceThreads({ db: storySqlite(), workspaceId: NORTHWIND });
    expect(rows).toHaveLength(2);
    expect(rows[1]?.summary).toBe('Asked about the new appointments card.');
  });

  it('still offers a new topic after a long pause', async () => {
    store.setState({ voiceThread: threadOf({ minutesAgo: 31 }) });

    render(<AssistantMenu />);
    await openMenu();

    screen.getByRole('menuitem', { name: 'New topic' });
    screen.getByRole('menuitem', { name: 'Clear conversation' });
  });

  it('is the clear button itself when there is no topic to leave', async () => {
    render(<AssistantMenu />);

    await screen.findByRole('button', { name: 'Clear conversation' });
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });

  it('asks in place before it clears the conversation', async () => {
    store.setState({ voiceThread: threadOf({ minutesAgo: 2 }) });
    const clear = vi.spyOn(store.getState(), 'clearVoiceTurns');

    render(<AssistantMenu />);
    await openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clear conversation' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    screen.getByText('Deletes every phrase of this workspace.');
    expect(clear).not.toHaveBeenCalled();
    clear.mockRestore();
  });
});
