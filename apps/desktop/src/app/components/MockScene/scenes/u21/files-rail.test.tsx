// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../registry';
import { U21_FILES_RAIL_SCENES } from './files-rail';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WAIT = { timeout: 3_000 };

const renderScene = ({
  name,
  paneWidth,
}: {
  readonly name: keyof typeof U21_FILES_RAIL_SCENES;
  readonly paneWidth: number;
}) => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, paneWidth, 800),
  );
  const Scene = U21_FILES_RAIL_SCENES[name];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const toolbar = (): HTMLElement =>
  document.querySelector('[data-slot="diff-toolbar"]') as HTMLElement;

describe('the u21 files rail scene', () => {
  it('registers the docked scene under the name the plan uses', () => {
    expect(Object.keys(MOCK_SCENES)).toContain('branch-files-docked');
    expect(Object.keys(U21_FILES_RAIL_SCENES)).toEqual(['branch-files-docked']);
  });

  it('opens the Changes entry in the sidebar with its six files and the tree on the right', async () => {
    renderScene({ name: 'branch-files-docked', paneWidth: 1676 });

    const rail = await screen.findByRole('tablist', { name: 'Branch pages' }, WAIT);
    const files = within(rail).getByRole('tab', { name: /^Changes/ });
    expect(files.getAttribute('aria-selected')).toBe('true');
    expect(files.textContent).toBe('Changes6');
    expect(within(rail).queryByRole('navigation', { name: 'Changed files' })).toBeNull();
    const fileRail = within(screen.getByRole('complementary', { name: 'Files' }));
    expect(fileRail.getByRole('navigation', { name: 'Changed files' })).toBeDefined();
    expect(fileRail.getByRole('button', { name: 'Filter and group files' })).toBeDefined();
    expect(within(toolbar()).queryByRole('tab', { name: /^Changes/ })).toBeNull();
    const title = screen.getByRole('heading', { level: 1 });
    expect(title.textContent).toMatch(/fix-duplicate-credit/);
    expect(title.textContent).not.toBe('Changes');
    expect(screen.queryByRole('button', { name: 'Sections' })).toBeNull();
  });
});
