// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import type { SessionDecision } from '@goodboy/types';
import { importStore, resetStoryStore, type StoryStore } from '../../store/storyHarness';
import { ContextTab } from '../../features/session/components/ContextTab';
import { openLens } from '../../features/session/openLens';
import {
  SESSION_ID,
  seedActivityRunScene,
} from '../../app/components/MockScene/scenes/activityRunSeed';

const h = vi.hoisted(() => {
  const ledger: ReadonlyArray<SessionDecision> = [];
  return { ledger, persistRead: vi.fn(async () => undefined) };
});
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../store/storyHarness')).dbModuleMock({
    setSessionContextSeenAt: h.persistRead,
    listSessionDecisions: async () => h.ledger,
    listAskThreads: async () => [],
  }),
);

let store: StoryStore;
beforeAll(async () => {
  store = await importStore();
});
beforeEach(async () => {
  await resetStoryStore();
  seedActivityRunScene();
  store.setState({ navigate: store.getInitialState().navigate });
  h.ledger = store.getState().sessionDecisions[SESSION_ID] ?? [];
  h.persistRead.mockReset();
  h.persistRead.mockResolvedValue(undefined);
});
afterEach(cleanup);

const session = () => {
  const found = store.getState().sessions.find((candidate) => candidate.id === SESSION_ID);
  if (found === undefined) {
    throw new Error('Missing session');
  }
  return found;
};
const mount = () => render(<ContextTab session={session()} />);
const open = () => store.getState().openContextDrawer({ sessionId: SESSION_ID });
const leave = () => openLens({ sessionId: SESSION_ID, lens: null });

describe('Context tab', () => {
  it('keeps New until you leave the tab, then has read them', async () => {
    const before = store.getState().sessionContextSeenAt[SESSION_ID];
    open();
    const view = mount();
    await screen.findByText('New');
    expect(store.getState().drawer).toBeNull();
    expect(store.getState().sessionContextSeenAt[SESSION_ID]).toBe(before);

    leave();
    view.unmount();
    await waitFor(() => expect(h.persistRead).toHaveBeenCalledOnce());
    open();
    mount();
    await screen.findByTestId('context-tab');
    expect(screen.queryByText('New')).toBeNull();
  });

  it('keeps New when the page is only drawn again', async () => {
    open();
    const view = mount();
    await screen.findByText('New');
    view.unmount();
    mount();
    await screen.findByText('New');
    expect(h.persistRead).not.toHaveBeenCalled();
  });

  it('keeps New for the next visit when the read could not be saved', async () => {
    h.persistRead.mockRejectedValueOnce(new Error('disk full'));
    open();
    const view = mount();
    await screen.findByText('New');
    leave();
    view.unmount();
    await waitFor(() => expect(h.persistRead).toHaveBeenCalledOnce());
    open();
    mount();
    await screen.findByText('New');
  });

  it('draws where it stands as one part and keeps the complete context for copying', async () => {
    open();
    mount();
    const tab = await screen.findByTestId('context-tab');
    const where = within(within(tab).getByRole('region', { name: 'Where it stands' }));
    where.getByText('Dedupe check and idempotency column are live in payments-api');
    where.getByRole('list', { name: 'Next' });
    where.getByRole('list', { name: 'Learned' });
    screen.getByRole('button', { name: 'Copy context' });
  });
});
