// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { EmptySessionStart } from '.';

const WORKSPACE = aWorkspace({ name: 'Cascadia' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: '' });
const GOAL = 'add a CSV export to ledger-core';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [SESSION],
  });
});

afterEach(() => {
  cleanup();
});

const field = (): HTMLTextAreaElement => screen.getByRole<HTMLTextAreaElement>('textbox');

const renderStart = () =>
  render(
    <ToastProvider>
      <EmptySessionStart session={SESSION} />
    </ToastProvider>,
  );

describe('the start composer of an empty session', () => {
  it('holds the drafted goal unsent', () => {
    store.getState().setSessionStartDraft({ sessionId: SESSION.id, text: GOAL });

    renderStart();

    expect(field().value).toBe(GOAL);
  });

  it('keeps an edited draft when the page closes and drops it once cleared', () => {
    store.getState().setSessionStartDraft({ sessionId: SESSION.id, text: GOAL });
    const view = renderStart();

    fireEvent.change(field(), { target: { value: `${GOAL} and a header row` } });
    view.unmount();

    expect(store.getState().sessionStartDrafts[SESSION.id]).toBe(`${GOAL} and a header row`);

    const again = renderStart();
    fireEvent.change(field(), { target: { value: '' } });
    again.unmount();

    expect(store.getState().sessionStartDrafts[SESSION.id]).toBeUndefined();
  });
});
