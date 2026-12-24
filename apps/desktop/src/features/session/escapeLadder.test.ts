// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import { locationKey } from '../../store/slices/navigation/locationKey';
import { sessionPlace } from '../../store/slices/navigation/place';
import { escapeLadder } from './escapeLadder';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });

const RUNS = sessionPlace({ sessionId: SESSION, lens: 'workflows' });
const ISSUE = sessionPlace({
  sessionId: SESSION,
  lens: 'github_issue',
  target: { kind: 'github-issue', issueNumber: 42 },
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE,
    currentSessionId: SESSION,
    sessions: [aSession({ id: SESSION, workspaceId: WORKSPACE })],
  });
});

afterEach(() => {
  document.body.innerHTML = '';
});

const keyNow = (): string =>
  locationKey({ place: captureLocation({ state: useAppStore.getState() }).place });

const depthNow = (): number => useAppStore.getState().navigation[WORKSPACE]?.entries.length ?? 0;

type FieldParams = {
  readonly value: string;
};

const focusField = ({ value }: FieldParams): HTMLTextAreaElement => {
  const field = document.createElement('textarea');
  field.value = value;
  document.body.append(field);
  field.focus();
  return field;
};

describe('the Esc ladder', () => {
  it('leaves a field that holds text and keeps the text and the page', () => {
    useAppStore.getState().navigate({ to: ISSUE });
    const field = focusField({ value: 'Check the retry header' });

    escapeLadder({});

    expect(document.activeElement).not.toBe(field);
    expect(field.value).toBe('Check the retry header');
    expect(keyNow()).toBe(locationKey({ place: ISSUE }));
  });

  it('goes past an empty field to the back row', () => {
    useAppStore.getState().navigate({ to: ISSUE });
    focusField({ value: '' });

    escapeLadder({});

    expect(keyNow()).toBe(`s/${SESSION}`);
  });

  it('treats a focused checkbox as an empty field and goes on to the back row', () => {
    useAppStore.getState().navigate({ to: ISSUE });
    const box = document.createElement('input');
    box.type = 'checkbox';
    document.body.append(box);
    box.focus();

    escapeLadder({});

    expect(keyNow()).toBe(`s/${SESSION}`);
  });

  it('leaves the page and the drawer alone while a menu or dialog is open', () => {
    useAppStore.getState().navigate({ to: ISSUE });
    useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: SESSION, payload: null });
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);

    escapeLadder({});

    expect(useAppStore.getState().drawer).not.toBeNull();
    expect(keyNow()).toBe(locationKey({ place: ISSUE }));
  });

  it('closes an open drawer before it moves the page', () => {
    useAppStore.getState().navigate({ to: RUNS });
    useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: SESSION, payload: null });

    escapeLadder({});

    expect(useAppStore.getState().drawer).toBeNull();
    expect(keyNow()).toBe(`s/${SESSION}/workflows`);
  });

  it('leaves a drawer parked under a page alone', () => {
    useAppStore.getState().navigate({ to: RUNS });
    useAppStore.getState().openDrawer({
      kind: 'conversation',
      sessionId: SESSION,
      payload: { threadId: 'thread-harborline' },
    });
    useAppStore.getState().navigate({ studio: { kind: 'impact', scope: null } });

    escapeLadder({});

    expect(useAppStore.getState().drawer?.kind).toBe('conversation');
    expect(useAppStore.getState().appStudio?.kind).toBe('impact');
  });

  it('does what the back row does on a list page', () => {
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION, lens: 'linear' }) });

    escapeLadder({});

    expect(keyNow()).toBe(`s/${SESSION}`);
  });

  it('stays on a page tab, which has no back row', () => {
    useAppStore.getState().navigate({ to: RUNS });
    const before = keyNow();

    escapeLadder({});

    expect(keyNow()).toBe(before);
  });

  it('does nothing on the Overview, which has no back row', () => {
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION }) });
    const depth = depthNow();

    escapeLadder({});

    expect(keyNow()).toBe(`s/${SESSION}`);
    expect(depthNow()).toBe(depth);
  });

  it('goes back to the page before as a history step, so Forward returns to the issue', () => {
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION }) });
    useAppStore.getState().navigate({ to: ISSUE });
    const depth = depthNow();
    const issueKey = keyNow();

    escapeLadder({});

    expect(depthNow()).toBe(depth);
    expect(keyNow()).toBe(`s/${SESSION}`);

    useAppStore.getState().forward();
    expect(depthNow()).toBe(depth);
    expect(keyNow()).toBe(issueKey);
  });
});
