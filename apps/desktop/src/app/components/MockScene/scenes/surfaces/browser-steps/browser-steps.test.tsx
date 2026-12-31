// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { BROWSER_STEPS_SCENES } from './browser-steps';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const STATES = [
  ['browser-steps', 'Typing in Description'],
  ['browser-steps-ask', 'The Scout asks to press "Send refund" on acme.test'],
  ['browser-steps-ask-narrow', 'The Scout asks to press "Send refund" on acme.test'],
  ['browser-steps-closed', '9 steps on acme.test, pressed Save, 3 min'],
  ['browser-steps-closed-failed', '8 steps on acme.test, no save pressed, 1 min, 1 failed'],
  ['browser-steps-failed', "Couldn't click Edit, the button was gone"],
  ['browser-steps-many', '32 earlier steps'],
  ['browser-steps-many-narrow', '32 earlier steps'],
] as const;

describe('the browser steps scenes', () => {
  it.each(STATES)('%s says %s', async (name, text) => {
    const Scene = BROWSER_STEPS_SCENES[name];
    render(<Scene />);

    await screen.findByText(text);
    expect(MOCK_SCENES[name]).toBe(Scene);
  });

  it('opens the closed line again', async () => {
    const Scene = BROWSER_STEPS_SCENES['browser-steps-closed'];
    render(<Scene />);

    fireEvent.click(await screen.findByRole('button', { name: /^9 steps on acme.test/ }));

    await screen.findByText('Pressed Save, as you asked');
    screen.getByRole('button', { name: '4 earlier steps' });
  });

  it('draws no list for an agent with no step kept', async () => {
    const Scene = BROWSER_STEPS_SCENES['browser-steps-old'];
    render(<Scene />);

    await screen.findByText('Done');
    expect(screen.queryByRole('list', { name: 'Steps in the browser' })).toBeNull();
    expect(screen.queryByText(/steps? on acme.test/)).toBeNull();
  });
});
