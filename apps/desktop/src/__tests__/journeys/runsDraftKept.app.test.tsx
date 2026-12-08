// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => undefined),
  emit: vi.fn(async () => undefined),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  WAIT,
  boot,
  installNavigationHooks,
  installStoryBridge,
  settle,
  useAppStore,
} from '../surfaces/navigation-flows/harness';

installNavigationHooks();
installStoryBridge();

const GOAL = 'Stop notify-relay from posting a credit twice';
const SETTLE_ROUNDS = 12;

const WINDOW_RECT = {
  x: 0,
  y: 0,
  top: 0,
  left: 0,
  right: 1280,
  bottom: 800,
  width: 1280,
  height: 800,
};

type TabParams = {
  readonly name: RegExp;
};

const openTab = async ({ name }: TabParams): Promise<void> => {
  const tabs = await screen.findByRole('tablist', { name: 'Session pages' });
  await userEvent.setup({ pointerEventsCheck: 0 }).click(within(tabs).getByRole('tab', { name }));
  await settle(SETTLE_ROUNDS);
};

const openStartField = async (): Promise<void> => {
  await userEvent
    .setup({ pointerEventsCheck: 0 })
    .click(await screen.findByRole('button', { name: 'Start a run' }, WAIT));
  await settle(SETTLE_ROUNDS);
};

const shownGoalField = (): HTMLTextAreaElement => {
  const shown = screen
    .getAllByRole('textbox', { name: 'Start a run' })
    .filter((field) => field.closest('[inert]') === null);
  const [field] = shown;
  if (shown.length !== 1 || !(field instanceof HTMLTextAreaElement)) {
    throw new Error(`expected one shown Start a run field, found ${shown.length}`);
  }
  return field;
};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    ...WINDOW_RECT,
    toJSON: () => WINDOW_RECT,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('journey: a goal typed in Runs survives a visit to the Overview', () => {
  it('keeps the typed goal after Overview and back to Runs', async () => {
    await boot({ seed: 'pr' });
    await openTab({ name: /^Runs/ });
    await openStartField();
    const field = await waitFor(shownGoalField, WAIT);
    await userEvent.setup({ pointerEventsCheck: 0 }).type(field, GOAL);

    await openTab({ name: /^Overview/ });
    act(() => useAppStore.getState().back());
    await settle(SETTLE_ROUNDS);

    expect((await waitFor(shownGoalField, WAIT)).value).toBe(GOAL);
  });
});
