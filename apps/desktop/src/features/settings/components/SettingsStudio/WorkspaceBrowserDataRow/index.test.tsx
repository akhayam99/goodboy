// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { WorkspaceBrowserDataRow } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const NORTHWIND = nextWorkspaceId();
const SESSION_ID = nextSessionId();

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await openStorySqlite();
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: NORTHWIND,
    currentSessionId: SESSION_ID,
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: NORTHWIND })],
  });
});

afterEach(cleanup);

describe('WorkspaceBrowserDataRow', () => {
  it('points to the browser menu and opens the browser without clearing anything', () => {
    render(<WorkspaceBrowserDataRow />);
    screen.getByText("Use the browser's ⋯ menu. It picks this site or everything.");

    fireEvent.click(screen.getByRole('button', { name: 'Open the browser' }));

    expect(store.getState().drawer?.kind).toBe('browser');
  });
});
