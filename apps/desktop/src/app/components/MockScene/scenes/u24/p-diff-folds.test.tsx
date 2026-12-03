// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../registry';
import { U24_P_DIFF_FOLDS_SCENES } from './p-diff-folds';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WAIT = { timeout: 3_000 };

const renderScene = () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 1676, 800),
  );
  const Scene = U24_P_DIFF_FOLDS_SCENES['branch-files-deep'];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const fileRail = (): HTMLElement => screen.getByRole('complementary', { name: 'Files' });

describe('the u24 diff folds scene', () => {
  it('registers under the name the plan uses', () => {
    expect(Object.keys(U24_P_DIFF_FOLDS_SCENES)).toEqual(['branch-files-deep']);
    expect(Object.keys(MOCK_SCENES)).toContain('branch-files-deep');
  });

  it('draws 39 files in a deep tree in the file rail of the Changes entry', async () => {
    renderScene();

    const rail = await screen.findByRole('tablist', { name: 'Branch pages' }, WAIT);
    const files = within(rail).getByRole('tab', { name: /^Changes/ });
    expect(files.textContent).toBe('Changes39');
    expect(
      within(fileRail()).getAllByRole('treeitem', { name: /roundHalfEven\.ts/ }).length,
    ).toBeGreaterThan(0);
  });

  it('remembers a closed folder when the scene mounts again', async () => {
    const first = renderScene();
    await screen.findByRole('tablist', { name: 'Branch pages' }, WAIT);
    const tree = within(fileRail()).getByRole('tree');
    const folder = within(tree).getAllByRole('treeitem', { expanded: true })[0] as HTMLElement;
    expect(within(tree).queryAllByRole('treeitem', { expanded: false })).toHaveLength(0);

    fireEvent.click(within(folder).getByRole('button'));
    expect(folder.getAttribute('aria-expanded')).toBe('false');
    first.unmount();

    renderScene();
    await screen.findByRole('tablist', { name: 'Branch pages' }, WAIT);
    expect(
      within(within(fileRail()).getByRole('tree')).getAllByRole('treeitem', { expanded: false }),
    ).toHaveLength(1);
  });
});
