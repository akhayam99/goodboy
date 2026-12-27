// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import { PenButton } from '../../app/components/AppTopBar/PenButton';
import { noteEntryOf } from '../capture/testing/noteEntryOf';
import { homeNotes } from './homeNotes';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../store/storyHarness')).dbModuleMock({
    disconnectWorkspaceAndProjects: vi.fn(async () => undefined),
  }),
);

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const harborline = aWorkspace();
const northwind = { ...aWorkspace(), id: NORTHWIND, name: 'Northwind' };

describe('a workspace disconnected with a late reminder', () => {
  let useAppStore: StoryStore;

  beforeAll(async () => {
    useAppStore = await importStore();
  }, STORE_IMPORT_TIMEOUT_MS);

  beforeEach(async () => {
    await resetStoryStore();
    useAppStore.setState({
      workspaces: [harborline, northwind],
      currentWorkspaceId: harborline.id,
      captureEntries: [
        noteEntryOf({
          id: 'line-northwind',
          workspaceId: NORTHWIND,
          text: 'Call the auditor',
          trigger: 'time',
          dueAt: Date.now() - 60_000,
        }),
      ],
      emitNotification: vi.fn(async () => undefined),
    });
  });

  afterEach(cleanup);

  it('leaves the sentence of Home and the dot on the pen with it', async () => {
    await useAppStore.getState().disconnectWorkspace(NORTHWIND);
    render(<PenButton />);

    expect(useAppStore.getState().workspaces.map(({ name }) => name)).not.toContain('Northwind');
    expect(
      homeNotes.countsOf({ entries: useAppStore.getState().captureEntries, now: Date.now() }),
    ).toEqual({ late: 0, today: 0 });
    expect(screen.queryByRole('button', { name: /late/ })).toBeNull();
  });
});
