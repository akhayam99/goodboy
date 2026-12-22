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
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CommandCenter } from '../../../../app/components/AppTopBar/CommandCenter';
import { ToastProvider } from '../../../../shared/components/Toast';
import { NAMES } from '../../../../shared/utils/names';
import { PaletteOverlay } from './index';
import { ASSISTANT_NAME } from '../../../voice/ASSISTANT_NAME';
import { loadVoiceEngine } from '../../../voice/loadVoiceEngine';
import { voiceTurnListOf } from '../../../../test/voiceTurnListOf';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Open the Northwind invoice export' });

let store: StoryStore;
let themeOf: () => string;
let resetTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
  const theme = await import('../../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  resetTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  resetTheme();
  store.setState({ sessions: [A], currentSessionId: A.id });
});

afterEach(() => {
  cleanup();
});

const renderPalette = () => {
  const onClose = vi.fn();
  render(
    <ToastProvider>
      <CommandCenter />
      <PaletteOverlay onClose={onClose} />
    </ToastProvider>,
  );
  return { onClose, input: screen.getByRole('combobox', { name: NAMES.searchOrRun }) };
};

const type = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
};

const optionNames = () =>
  screen.queryAllByRole('option').map((option) => option.getAttribute('aria-label'));

const selectedName = () =>
  screen
    .getAllByRole('option')
    .find((option) => option.getAttribute('aria-selected') === 'true')
    ?.getAttribute('aria-label');

describe('typed phrases in Search or run', () => {
  it('shows Do it first for a phrase and runs it on Enter, with a peek and a typed history entry', async () => {
    const { input, onClose } = renderPalette();

    type(input, 'switch to light theme');

    expect(optionNames()[0]).toBe('Do it: switch to light theme');
    expect(selectedName()).toBe('Do it: switch to light theme');
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(themeOf()).toBe('light'));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: ASSISTANT_NAME }).textContent).toContain('light'),
    );
    expect(store.getState().voicePeekId).not.toBeNull();
    const entry = voiceTurnListOf({ state: store.getState() }).find(
      (row) => row.said === 'switch to light theme',
    );
    expect(entry?.source).toBe('typed');
  });

  it('puts Ask first and makes it the Enter default for a question Goodboy answers', () => {
    const { input } = renderPalette();

    type(input, 'which agents are running?');

    expect(optionNames()[0]).toBe('Ask Goodboy: which agents are running?');
    expect(selectedName()).toBe('Ask Goodboy: which agents are running?');
  });

  it('puts Ask Goodboy first for the owner status phrase with the thing first', () => {
    const { input } = renderPalette();

    type(input, 'ma la card nuova degli appuntamenti a che stato è?');

    expect(optionNames()[0]).toBe(
      'Ask Goodboy: ma la card nuova degli appuntamenti a che stato è?',
    );
  });

  it('labels an answerable question Ask Goodboy even without a question word', () => {
    const { input } = renderPalette();

    type(input, 'la PR aperta è verde');

    expect(optionNames()[0]).toBe('Ask Goodboy: la PR aperta è verde');
  });

  it('keeps a question about the code for the chat', () => {
    store.setState({ currentWorkspaceId: A.workspaceId });
    const { input } = renderPalette();

    type(input, 'where do we validate IBANs?');

    expect(optionNames().some((name) => name?.startsWith('Ask Goodboy') === true)).toBe(true);
    expect(optionNames()[0]?.startsWith('Ask Goodboy')).toBe(false);
  });

  it('keeps a pure search term as search', () => {
    const { input } = renderPalette();

    type(input, 'Fix the rounding');

    expect(optionNames()[0]).not.toBe('Do it: Fix the rounding');
    expect(selectedName()).not.toBe('Do it: Fix the rounding');
    expect(selectedName()).toBe(A.goal);

    type(input, 'rounding');

    expect(optionNames().some((name) => name?.startsWith('Do it') === true)).toBe(false);
  });

  it('puts Do it first for a short command that no result matches', () => {
    store.setState({ sessions: [A, B] });
    const { input } = renderPalette();

    type(input, 'open northwind');

    expect(optionNames()).toContain(B.goal);
    expect(optionNames()[0]).toBe('Do it: open northwind');
  });

  it('keeps search first for a long query that a session goal contains, and Enter opens it', async () => {
    stubStoryInvoke({
      budget_rule_list: [],
      budget_alerts_list: [],
      workflow_list: [],
      step_def_list: [],
    });
    const { input, onClose } = renderPalette();

    type(input, 'rounding drift in the settlement export');

    const names = optionNames();
    expect(names[0]).toBe(A.goal);
    expect(names).toContain('Do it: rounding drift in the settlement export');
    expect(selectedName()).toBe(A.goal);
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => undefined);
    expect(store.getState().voiceHeard).toBeNull();
  });

  it('closes on Esc and runs nothing', async () => {
    const { input, onClose } = renderPalette();
    type(input, 'switch to light theme');

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => undefined);
    expect(themeOf()).toBe('dark');
    expect(store.getState().voiceHeard).toBeNull();
  });

  it('shows no peek for a phrase run while the Voice page is open', async () => {
    store.setState({ appStudio: { kind: 'voice' } });
    const { input } = renderPalette();

    type(input, 'switch to light theme');
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    expect(store.getState().voicePeekId).toBeNull();
  });
});
