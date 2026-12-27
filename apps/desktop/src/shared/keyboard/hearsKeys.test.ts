import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { hearsKeys } from './hearsKeys';
import { keyOwnerOf } from './keyOwnerOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../lib/db', async () => (await import('../../store/storyHarness')).dbLibModuleMock());
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());

let store: StoryStore;

type PageParams = {
  readonly markup: string;
};

const cardOn = ({ markup }: PageParams): Element => {
  document.body.innerHTML = markup;
  const card = document.querySelector('[data-card]');
  if (card === null) {
    throw new Error('no card on the page');
  }
  return card;
};

const isHeard = ({ markup }: PageParams): boolean =>
  hearsKeys({ state: store.getState(), element: cardOn({ markup }) });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('who hears the numbers and Enter', () => {
  it('is the card in view when nothing else asks', () => {
    expect(isHeard({ markup: '<div data-card></div>' })).toBe(true);
    expect(isHeard({ markup: '<div inert><div data-card></div></div>' })).toBe(false);
  });

  it('is an open overlay before the card behind it, and the card inside it', () => {
    expect(isHeard({ markup: '<div data-card></div><div role="dialog"></div>' })).toBe(false);
    expect(
      isHeard({ markup: '<div role="dialog"><ul role="listbox"></ul><p data-card></p></div>' }),
    ).toBe(true);
    expect(
      isHeard({ markup: '<div role="dialog"><p data-card></p></div><div role="menu"></div>' }),
    ).toBe(false);
  });

  it('stays with the card beside a card of the app or a list of Fido', () => {
    const beside = [
      '<div data-dropdown-portal data-hover-surface><div role="dialog"></div></div>',
      '<div data-voice-miss><div role="listbox"></div></div>',
    ];
    for (const markup of beside) {
      expect(isHeard({ markup: `<div data-card></div>${markup}` })).toBe(true);
    }
  });

  it('is the notes panel from the press, before anything of it is drawn', () => {
    store.getState().openNotes({});
    expect(isHeard({ markup: '<div data-card></div>' })).toBe(false);
    expect(keyOwnerOf({ state: store.getState() })).toBe('overlay');
  });
});
