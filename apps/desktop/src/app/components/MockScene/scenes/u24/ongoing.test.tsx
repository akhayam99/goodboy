// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { U24_ONGOING_SCENES } from './ongoing';

type MountParams = { readonly id: keyof typeof U24_ONGOING_SCENES };

const mount = ({ id }: MountParams) => {
  const Scene = U24_ONGOING_SCENES[id];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the ongoing scenes', () => {
  it('offers Star it on a tracker issue and no workspace tab', () => {
    mount({ id: 'linkwork-star' });

    expect(screen.getAllByRole('option').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole('tab', { name: /Whole workspace/ })).toBeNull();
    const preview = within(screen.getByLabelText('Link preview'));
    expect(preview.getByRole('button', { name: 'Star it' })).toBeDefined();

    fireEvent.mouseMove(screen.getByRole('option', { name: /Ledger cleanup/ }));
    expect(
      within(screen.getByLabelText('Link preview'))
        .getByRole('button', { name: 'Starred' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});
