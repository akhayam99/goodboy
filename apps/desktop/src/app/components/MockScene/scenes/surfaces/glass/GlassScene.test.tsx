// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { GLASS_SCENES } from './GlassScene';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const rootMaterial = (): string | null => document.documentElement.getAttribute('data-material');

describe('the glass scenes', () => {
  it('registers glass on and off in both themes for the capture', () => {
    expect(Object.keys(GLASS_SCENES)).toEqual([
      'glass-solid-dark',
      'glass-on-dark',
      'glass-solid-light',
      'glass-on-light',
    ]);
    for (const [id, Scene] of Object.entries(GLASS_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it.each([
    ['glass-solid-dark', null, null],
    ['glass-on-dark', 'glass', null],
    ['glass-solid-light', null, 'light'],
    ['glass-on-light', 'glass', 'light'],
  ] as const)('%s sets the material and the theme on the page', (id, material, theme) => {
    const Scene = GLASS_SCENES[id];
    render(<Scene />);

    expect(rootMaterial()).toBe(material);
    expect(document.documentElement.getAttribute('data-theme')).toBe(theme);
    screen.getByText('Merged payments-api #418');
  });

  it('puts the page back to solid when the scene goes away', () => {
    const Scene = GLASS_SCENES['glass-on-dark'];
    const { unmount } = render(<Scene />);
    expect(rootMaterial()).toBe('glass');

    unmount();

    expect(rootMaterial()).toBeNull();
  });
});
