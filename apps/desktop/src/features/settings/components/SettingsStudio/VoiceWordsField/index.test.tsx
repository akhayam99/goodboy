// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { VoiceWordsField } from '.';

let store: StoryStore;

const LONG_WORD = `Harborline${'Cascadia'.repeat(3)}Acmeco`;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

afterEach(cleanup);

const input = (): HTMLElement => screen.getByLabelText('Word to add');

const addButton = (): HTMLElement => screen.getByRole('button', { name: 'Add word' });

const rows = (): ReadonlyArray<string> =>
  within(screen.getByRole('list', { name: 'Words you use' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent ?? '');

describe('the words you use in Settings', () => {
  it('says in one line that there are none yet, only once they were read', async () => {
    render(<VoiceWordsField />);
    expect(screen.queryByText(/^No words yet/)).toBeNull();
    expect(screen.getByLabelText('Loading the words you use')).toBeInstanceOf(HTMLElement);
    await screen.findByText(/^No words yet/);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('adds a word by hand and marks only the learned ones', async () => {
    const user = userEvent.setup();
    const field = document.createElement('textarea');
    await store.getState().noteVoiceCorrections({ words: ['Northwind', 'Northwind'], field });
    render(<VoiceWordsField />);
    expect(addButton().hasAttribute('disabled')).toBe(true);
    await user.type(input(), '  Harborline {Enter}');
    await waitFor(() => expect(rows()).toEqual(['HarborlineRemove', 'NorthwindLearnedRemove']));
    expect(input()).toHaveProperty('value', '');
  });

  it('refuses a word it has, a key and more than 40 letters', async () => {
    const user = userEvent.setup();
    await store.getState().addVoiceWord({ word: 'Harborline' });
    render(<VoiceWordsField />);
    await user.type(input(), 'harborline{Enter}');
    expect((await screen.findByRole('alert')).textContent).toContain('already in the list');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    await user.clear(input());
    expect(screen.queryByRole('alert')).toBeNull();
    await user.type(input(), `ghp_${'a1B2'.repeat(9)}{Enter}`);
    expect((await screen.findByRole('alert')).textContent).toContain('looks like a key');
    await user.clear(input());
    await user.type(input(), `${LONG_WORD}xyz`);
    expect(input()).toHaveProperty('value', LONG_WORD);
    expect(rows()).toHaveLength(1);
  });

  it('removes a word, offers undo and keeps the keyboard in the list', async () => {
    const user = userEvent.setup();
    await store.getState().addVoiceWord({ word: LONG_WORD });
    await store.getState().addVoiceWord({ word: 'Harborline' });
    render(<VoiceWordsField />);
    screen.getByRole('button', { name: `Remove word: ${LONG_WORD}` }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(rows()).toEqual(['HarborlineRemove']));
    expect(document.activeElement).toBe(input());
    await store.getState().undoLastOperation();
    await waitFor(() => expect(rows()).toEqual(['HarborlineRemove', `${LONG_WORD}Remove`]));
  });

  it('keeps the list and the typed word when saving fails, and a second press saves', async () => {
    const user = userEvent.setup();
    await store.getState().addVoiceWord({ word: 'Acme' });
    render(<VoiceWordsField />);
    injectDbFault({ match: /UPDATE settings/ });
    await user.type(input(), 'Harborline{Enter}');
    await waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't add the word"),
    );
    expect(rows()).toEqual(['AcmeRemove']);
    expect(input()).toHaveProperty('value', 'Harborline');
    await user.click(addButton());
    await waitFor(() => expect(rows()).toEqual(['HarborlineRemove', 'AcmeRemove']));
  });

  it('says that the list was not read and reads it again on Retry', async () => {
    const user = userEvent.setup();
    injectDbFault({ match: /FROM settings/ });
    render(<VoiceWordsField />);
    await user.click(await screen.findByRole('button', { name: 'Retry' }));
    await screen.findByText(/^No words yet/);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
