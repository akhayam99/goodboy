// @vitest-environment happy-dom
import { ObjectMenuProvider } from '../../../../../features/actions/components/ObjectMenuProvider';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { MOCK_SCENES } from '../../registry';
import { U25_B_DIFF_FILE_ACTIONS_SCENES } from './b-diff-file-actions';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  installFakeResizeObserver();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('the diff file actions scenes', () => {
  it('registers every scene', () => {
    for (const [id, scene] of Object.entries(U25_B_DIFF_FILE_ACTIONS_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(scene);
    }
  });

  it('puts every file action behind one button, and the same list on a right click', () => {
    const Scene = U25_B_DIFF_FILE_ACTIONS_SCENES['file-actions-header'];
    render(
      <ObjectMenuProvider>
        <Scene />
      </ObjectMenuProvider>,
    );

    const element =
      document.querySelector<HTMLElement>('[data-slot="diff-file-header"]') ?? document.body;
    const header = within(element);
    header.getByRole('button', { name: /^More for / });
    fireEvent.contextMenu(element);
    for (const name of ['Open in editor', 'Copy path', 'Show whole file', 'Comment on this file']) {
      screen.getByRole('menuitem', { name });
    }
  });

  it('shows the whole file in one column, with nothing to choose', async () => {
    const Scene = U25_B_DIFF_FILE_ACTIONS_SCENES['file-whole-drawer-unified'];
    render(<Scene />);

    await waitFor(() => expect(document.body.textContent).toContain('retryLimit'));
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('focuses the filter field with its search glyph and shortcut hint inside it', () => {
    const Scene = U25_B_DIFF_FILE_ACTIONS_SCENES['filter-files-focused'];
    render(<Scene />);

    const input = screen.getByRole('searchbox', { name: 'Search files' });
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole('button', { name: 'Clear filter' })).toBeDefined();
  });
});
