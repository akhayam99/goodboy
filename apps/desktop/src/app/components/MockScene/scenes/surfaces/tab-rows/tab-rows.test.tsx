// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { TAB_ROWS_SCENES } from './tab-rows';

const IDS = Object.keys(TAB_ROWS_SCENES);
const ROW_NAMES = ['Session', 'Branch', 'Connections', 'Impact', 'Workflows', 'Meeting'];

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
});
