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
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { BoardEmpty } from './';

const HARBORLINE = aWorkspace({ name: 'Harborline' });
const PAYMENTS = aProject({ workspaceId: HARBORLINE.id, name: 'payments-api', kind: 'repo' });
const LEDGER = aProject({ workspaceId: HARBORLINE.id, name: 'ledger-core', kind: 'repo' });
const NOTIFY = aProject({ workspaceId: HARBORLINE.id, name: 'notify-relay', kind: 'repo' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [HARBORLINE],
    currentWorkspaceId: HARBORLINE.id,
    projects: [PAYMENTS],
  });
});

afterEach(cleanup);

const mount = async () => {
  render(
    <ToastProvider>
      <BoardEmpty workspaceId={HARBORLINE.id} />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

describe('the empty board', () => {
  it('asks the one next thing: what should get done first', async () => {
    await mount();

    screen.getByRole('heading', { level: 2, name: 'What should get done first?' });
    screen.getByRole('textbox', { name: 'Your task' });
    expect(screen.getByRole('button', { name: /^Start/ })).toHaveProperty('disabled', true);
  });

  it('starts the task that changes nothing from here', async () => {
    const startSessionFromDraft = vi.fn(async () => aSession({ workspaceId: HARBORLINE.id }));
    store.setState({ startSessionFromDraft });
    await mount();

    fireEvent.click(screen.getByRole('radio', { name: /Explain how payments-api works/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Start/ }));

    await waitFor(() => expect(startSessionFromDraft).toHaveBeenCalledOnce());
  });

  it('keeps the folders picked in a session draft, and names the first of them', async () => {
    store.setState({ projects: [PAYMENTS, LEDGER, NOTIFY] });
    store.getState().patchSessionDraft({
      workspaceId: HARBORLINE.id,
      patch: { projectIds: [LEDGER.id, NOTIFY.id] },
    });
    await mount();

    screen.getByRole('radio', { name: /Explain how ledger-core works/ });
    expect(store.getState().sessionDrafts[HARBORLINE.id]?.projectIds).toEqual([
      LEDGER.id,
      NOTIFY.id,
    ]);
  });

  it('shows the text written before, and an issue-free pick never erases any of it', async () => {
    const own = 'Move the ledger export to CSV';
    store.getState().patchSessionDraft({
      workspaceId: HARBORLINE.id,
      patch: { workflowGoal: own, agentPrompt: 'Read the export first' },
    });
    store.setState({ sessionDrafts: {} });
    await mount();
    const box = () => screen.getByRole('textbox', { name: 'Your task' });
    expect(box()).toHaveProperty('value', own);

    fireEvent.click(screen.getByRole('radio', { name: /Explain how payments-api works/ }));
    store.setState({ sessionDrafts: {} });
    act(() => store.getState().hydrateSessionDraft({ workspaceId: HARBORLINE.id }));
    expect(store.getState().sessionDrafts[HARBORLINE.id]).toMatchObject({
      heldGoal: own,
      agentPrompt: 'Read the export first',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Put your text back' }));
    expect(box()).toHaveProperty('value', own);
    expect(screen.queryByRole('button', { name: 'Put your text back' })).toBeNull();
  });

  it('takes the first folder when the draft has none of this workspace', async () => {
    store.getState().patchSessionDraft({
      workspaceId: HARBORLINE.id,
      patch: { projectIds: [LEDGER.id] },
    });
    await mount();

    expect(store.getState().sessionDrafts[HARBORLINE.id]?.projectIds).toEqual([PAYMENTS.id]);
  });
});
