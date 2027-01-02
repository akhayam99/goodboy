// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { SESSION, seedResolveScene } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { CondensedHeadContext } from '../../../session/condensedHeadContext';
import { BranchPage } from '.';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

it('keeps the title for a screen reader while the head is condensed', async () => {
  seedResolveScene({ expandedThreadId: null });
  render(
    <ToastProvider>
      <CondensedHeadContext.Provider value={{ isCondensed: true, setIsCondensed: () => undefined }}>
        <BranchPage session={SESSION} workingDir={null} />
      </CondensedHeadContext.Provider>
    </ToastProvider>,
  );

  const titles = await screen.findAllByRole('heading', { level: 1 });
  const drawn = titles.filter((title) => title.closest('.hidden') === null);
  expect(drawn).toHaveLength(1);
  expect(drawn[0]?.textContent).not.toBe('');
});
