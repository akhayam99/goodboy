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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { pressShortcut } from '../../../__tests__/helpers/pressKey';
import { registerShortcut } from '../../../shared/keyboard/dispatcher';
import { selectIsBoardShown } from '../../../shared/navigation/selectIsBoardShown';
import { selectIsHomeShown } from '../../../shared/navigation/selectIsHomeShown';
import { usePlaceShortcuts } from './index';

const harborline = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const openSettings = vi.fn();

let useAppStore: StoryStore;

const Harness = () => {
  usePlaceShortcuts({ openSettings });
  return null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  openSettings.mockClear();
  useAppStore.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    currentSessionId: null,
    appStudio: null,
  });
});

afterEach(cleanup);

describe('the place chords', () => {
  it('opens the page of each place on its number', () => {
    render(<Harness />);

    pressShortcut({ id: 'place.3' });
    expect(useAppStore.getState().appStudio?.kind).toBe('inbox');

    pressShortcut({ id: 'place.4' });
    expect(useAppStore.getState().appStudio?.kind).toBe('chat');

    pressShortcut({ id: 'place.6' });
    expect(useAppStore.getState().appStudio?.kind).toBe('workspace');

    pressShortcut({ id: 'place.7' });
    expect(useAppStore.getState().appStudio?.kind).toBe('connections');

    pressShortcut({ id: 'place.9' });
    expect(useAppStore.getState().appStudio?.kind).toBe('mail');

    pressShortcut({ id: 'place.10' });
    expect(useAppStore.getState().appStudio?.kind).toBe('team');
  });

  it('opens Home on the first number and the board on the second, over an open page', () => {
    render(<Harness />);
    pressShortcut({ id: 'place.3' });

    pressShortcut({ id: 'place.1' });
    expect(useAppStore.getState().appStudio).toBeNull();
    expect(selectIsHomeShown({ state: useAppStore.getState() })).toBe(true);

    pressShortcut({ id: 'place.3' });
    pressShortcut({ id: 'place.2' });
    expect(useAppStore.getState().appStudio).toBeNull();
    expect(selectIsHomeShown({ state: useAppStore.getState() })).toBe(false);
    expect(selectIsBoardShown({ state: useAppStore.getState() })).toBe(true);
  });

  it('opens Settings on the eighth number through the app, not as a studio', () => {
    render(<Harness />);

    pressShortcut({ id: 'place.8' });

    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('does nothing without a workspace open', () => {
    useAppStore.setState({ currentWorkspaceId: null });
    render(<Harness />);

    pressShortcut({ id: 'place.3' });

    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('lets a terminal tab chord take the same keys on the terminal page', () => {
    const picked = vi.fn();
    const stop = registerShortcut('terminal.tab2', () => {
      picked();
    });
    render(<Harness />);

    pressShortcut({ id: 'terminal.tab2' });

    expect(picked).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().appStudio).toBeNull();
    stop();
  });
});
