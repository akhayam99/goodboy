// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { WORKSPACE_PAGE_SCENES } from './place';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
});

describe('the Workspace page scenes', () => {
  it('registers both scenes for the capture', () => {
    expect(Object.keys(WORKSPACE_PAGE_SCENES).sort()).toEqual([
      'workspace-page',
      'workspace-page-models',
    ]);
    expect(MOCK_SCENES['workspace-page']).toBe(WORKSPACE_PAGE_SCENES['workspace-page']);
  });

  it('opens on Projects with the Workspace door lit', async () => {
    const Scene = WORKSPACE_PAGE_SCENES['workspace-page'];
    render(<Scene />);

    expect(await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT)).toBeDefined();
    expect(screen.getByRole('tab', { name: 'Projects' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('switches to Models when the tab is clicked', async () => {
    const Scene = WORKSPACE_PAGE_SCENES['workspace-page'];
    render(<Scene />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Models' }, WAIT));

    expect(await screen.findByRole('region', { name: 'Providers' }, WAIT)).toBeDefined();
  });
});
