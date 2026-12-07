// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { MOCK_SCENES } from '../../../registry';
import { TAB_ROWS_SCENES } from './tab-rows';

const IDS = Object.keys(TAB_ROWS_SCENES);
const ROW_NAMES = ['Session', 'Branch', 'Connections', 'Impact', 'Workflows', 'Meeting'];
const SOURCE_ROOTS = [
  join(__dirname, '../../../../../../../src'),
  join(__dirname, '../../../../../../../../../packages/ui/src'),
];
const UNDERLINE_VARIANT = ['variant', '"underline"'].join('=');

const sourcesOf = ({ dir }: { readonly dir: string }): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'node_modules' ? [] : sourcesOf({ dir: path });
    }
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the tab rows scenes', () => {
  it('registers dark, light, narrow dark and narrow light', () => {
    expect(IDS.sort()).toEqual([
      'tab-rows-dark',
      'tab-rows-light',
      'tab-rows-narrow-dark',
      'tab-rows-narrow-light',
    ]);
    for (const [id, Scene] of Object.entries(TAB_ROWS_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it.each(IDS)(
    'shows the six tab rows as one primitive with one selected tab each (%s)',
    async (id) => {
      const Scene = TAB_ROWS_SCENES[id];
      if (Scene === undefined) {
        throw new Error(`no scene ${id}`);
      }
      render(<Scene />);
      await waitFor(() => expect(screen.getAllByRole('tablist')).toHaveLength(ROW_NAMES.length));
      for (const name of ROW_NAMES) {
        const row = screen.getByRole('tablist', { name });
        expect(row.getAttribute('data-slot')).toBe('page-tabs');
        expect(within(row).getAllByRole('tab', { selected: true })).toHaveLength(1);
      }
    },
  );

  it('moves the selection and the fill on a click and on an arrow key', async () => {
    const Scene = TAB_ROWS_SCENES['tab-rows-dark'];
    if (Scene === undefined) {
      throw new Error('no scene');
    }
    render(<Scene />);
    const row = await waitFor(() => screen.getByRole('tablist', { name: 'Meeting' }));
    fireEvent.click(within(row).getByRole('tab', { name: 'Transcript' }));
    expect(within(row).getByRole('tab', { selected: true }).textContent).toBe('Transcript');
    fireEvent.keyDown(within(row).getByRole('tab', { name: 'Transcript' }), { key: 'ArrowRight' });
    expect(within(row).getByRole('tab', { selected: true }).textContent).toBe('Report');
    expect(row.querySelector('[data-slot="page-tabs-fill"]')).not.toBeNull();
  });

  it('leaves no underline tab variant in the app or the ui package', () => {
    const hits = SOURCE_ROOTS.flatMap((dir) => sourcesOf({ dir })).filter((path) =>
      readFileSync(path, 'utf8').includes(UNDERLINE_VARIANT),
    );
    expect(hits).toEqual([]);
  });
});
