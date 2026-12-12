// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { MOCK_SCENES } from '../../../registry';
import { HELP_SCENES } from './HelpScenes';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('the Help scenes', () => {
  it('registers every scene for the capture', () => {
    expect(Object.keys(HELP_SCENES).sort()).toEqual(['help-panel-open', 'help-shortcuts-wide']);
    Object.entries(HELP_SCENES).forEach(([id, Scene]) => expect(MOCK_SCENES[id]).toBe(Scene));
  });

  it('help-panel-open draws the Help panel beside the page, with its search and keys', async () => {
    const Scene = HELP_SCENES['help-panel-open'];
    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    const panel = await screen.findByRole('region', { name: /^Help/ }, WAIT);
    within(panel).getByRole('searchbox', { name: 'Search help' });
    within(panel).getByRole('button', { name: 'All shortcuts' });
    within(panel).getByRole('button', { name: "What's new" });
  });

  it('help-shortcuts-wide draws the shortcut groups on the Keyboard shortcuts page', async () => {
    const Scene = HELP_SCENES['help-shortcuts-wide'];
    render(<Scene />);

    await screen.findByRole('heading', { level: 1, name: 'Keyboard shortcuts' }, WAIT);
    screen.getByRole('heading', { name: 'Everywhere' });
    screen.getByRole('heading', { name: 'Terminal' });
  });
});
