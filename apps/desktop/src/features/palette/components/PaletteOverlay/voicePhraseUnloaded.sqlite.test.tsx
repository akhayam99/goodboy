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

type EngineLoad = {
  isFailing: boolean;
  calls: number;
};

const engineLoad = vi.hoisted((): EngineLoad => ({ isFailing: false, calls: 0 }));

vi.mock('../../../voice/loadVoiceEngine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../voice/loadVoiceEngine')>();
  return {
    loadVoiceEngine: async () => {
      engineLoad.calls += 1;
      if (engineLoad.isFailing) {
        throw new Error('voice chunk missing');
      }
      return actual.loadVoiceEngine();
    },
  };
});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CommandCenter } from '../../../../app/components/AppTopBar/CommandCenter';
import { ToastProvider } from '../../../../shared/components/Toast';
import { NAMES } from '../../../../shared/utils/names';
import { PaletteOverlay } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const PHRASE = 'switch to light theme';
const NOTICE = "Voice couldn't load. Showing search results only.";

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  engineLoad.isFailing = false;
  engineLoad.calls = 0;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  store.setState({ sessions: [A], currentSessionId: A.id });
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

const renderPalette = () => {
  render(
    <ToastProvider>
      <CommandCenter />
      <PaletteOverlay onClose={vi.fn()} />
    </ToastProvider>,
  );
  return screen.getByRole('combobox', { name: NAMES.searchOrRun });
};

const type = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
};

const optionNames = () =>
  screen.queryAllByRole('option').map((option) => option.getAttribute('aria-label'));

const notice = () => document.querySelector('[data-palette-voice-unloaded]')?.textContent ?? null;

describe('a typed phrase when voice cannot load', () => {
  it('keeps the search rows with a one line notice, and offers Do it once voice loads again', async () => {
    engineLoad.isFailing = true;
    const input = renderPalette();

    type(input, PHRASE);
    await waitFor(() => expect(notice()).toBe(NOTICE));
    expect(optionNames()).not.toContain(`Do it: ${PHRASE}`);
    expect(optionNames().length).toBeGreaterThan(0);
    const callsAfterFailure = engineLoad.calls;
    type(input, `${PHRASE} now`);
    expect(engineLoad.calls).toBe(callsAfterFailure);

    engineLoad.isFailing = false;
    type(input, '');
    expect(notice()).toBeNull();
    type(input, PHRASE);
    await waitFor(() => expect(optionNames()[0]).toBe(`Do it: ${PHRASE}`));
    expect(notice()).toBeNull();
  });
});
