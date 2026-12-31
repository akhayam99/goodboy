// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { BROWSER_START_SCENES } from './browser-start';

const LONG_HOST = 'analytics.eu-west.reports.harborline-payments-api.acme.test';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const STATES = [
  ['browser-start', 'Open analytics.acme.test'],
  ['browser-start-brief', 'Show the full brief'],
  ['browser-start-brief-open', 'Hide the full brief'],
  ['browser-start-failed', 'Retry'],
  ['browser-start-insecure', 'Retry'],
  ['browser-start-moved', `Use ${LONG_HOST}`],
  ['browser-start-old-brief', 'Show the full brief'],
  ['browser-start-one-block', `Open ${LONG_HOST}`],
  ['browser-start-wide', `Use ${LONG_HOST}`],
] as const;

describe('the browser start scenes', () => {
  it.each(STATES)('%s shows one card with its way on and Not now', async (name, label) => {
    const Scene = BROWSER_START_SCENES[name];
    render(<Scene />);

    await screen.findByRole('button', { name: label });
    screen.getByRole('button', { name: 'Not now' });
    expect(MOCK_SCENES[name]).toBe(Scene);
  });

  it('opens a named site by itself and still offers Not now', async () => {
    const Scene = BROWSER_START_SCENES['browser-start-alone'];
    render(<Scene />);

    await screen.findByText('Opening analytics.acme.test');
    screen.getByRole('button', { name: 'Not now' });
    expect(screen.queryByRole('button', { name: /^Open/ })).toBeNull();
    expect(MOCK_SCENES['browser-start-alone']).toBe(Scene);
  });

  it('says both ways on at a sign in page', async () => {
    const Scene = BROWSER_START_SCENES['browser-start-signin'];
    render(<Scene />);

    await screen.findByText('Sign in, or open another page of this site');
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
