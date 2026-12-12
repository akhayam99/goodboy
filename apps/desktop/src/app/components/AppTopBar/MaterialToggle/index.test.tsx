// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { STORAGE_KEYS } from '../../../../shared/lib/storage-keys';
import {
  applyDocumentMaterial,
  bootstrapMaterial,
  getAppliedMaterial,
} from '../../../../shared/lib/material';
import { MaterialToggle } from '.';

let stop: () => void = () => undefined;

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  act(() => applyDocumentMaterial({ material: 'solid' }));
});

afterEach(() => {
  stop();
  cleanup();
  act(() => applyDocumentMaterial({ material: 'solid' }));
});

describe('the material switch in the top bar', () => {
  it('starts solid on a fresh install', () => {
    stop = bootstrapMaterial();
    render(<MaterialToggle />);

    expect(getAppliedMaterial()).toBe('solid');
    expect(screen.queryByRole('button', { name: 'Make surfaces translucent' })).not.toBeNull();
  });

  it('turns glass on and off and names the way back each time', () => {
    stop = bootstrapMaterial();
    render(<MaterialToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Make surfaces translucent' }));

    expect(document.documentElement.getAttribute('data-material')).toBe('glass');
    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe('glass');

    fireEvent.click(screen.getByRole('button', { name: 'Make surfaces solid' }));

    expect(document.documentElement.getAttribute('data-material')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe('solid');
    expect(screen.queryByRole('button', { name: 'Make surfaces translucent' })).not.toBeNull();
  });

  it('comes back as glass after a relaunch', () => {
    stop = bootstrapMaterial();
    render(<MaterialToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Make surfaces translucent' }));
    stop();
    cleanup();
    act(() => applyDocumentMaterial({ material: 'solid' }));

    stop = bootstrapMaterial();
    render(<MaterialToggle />);

    expect(getAppliedMaterial()).toBe('glass');
    expect(screen.queryByRole('button', { name: 'Make surfaces solid' })).not.toBeNull();
  });

  it('follows a switch made in another window', () => {
    stop = bootstrapMaterial();
    render(<MaterialToggle />);

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.material, newValue: 'glass' }),
      );
    });

    expect(getAppliedMaterial()).toBe('glass');
    expect(screen.queryByRole('button', { name: 'Make surfaces solid' })).not.toBeNull();
  });

  it('reads an unknown stored value as solid', () => {
    localStorage.setItem(STORAGE_KEYS.material, 'frosted');

    stop = bootstrapMaterial();

    expect(getAppliedMaterial()).toBe('solid');
  });
});
