// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../../../../../store/runtime/worktreeStatuses/cache';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { OVERVIEW_CALM_SCENES } from './overview-calm';

type SceneName = keyof typeof OVERVIEW_CALM_SCENES;

const WAIT = { timeout: 5000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  window.localStorage.clear();
  await resetStoryStore();
  resetWorktreeStatusCache();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

type Params = { readonly name: SceneName };

const show = async ({ name }: Params) => {
  const Scene = OVERVIEW_CALM_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  return within(await screen.findByRole('region', { name: 'Branches' }, WAIT));
};

const filled = (): ReadonlyArray<string | null> =>
  [
    ...document.querySelectorAll('[data-central-column] [data-variant="primary"]:not([disabled])'),
  ].map((button) => button.textContent);

describe('the calm Overview scenes', () => {
  it('registers every scene', () => {
    for (const [name, Scene] of Object.entries(OVERVIEW_CALM_SCENES)) {
      expect(MOCK_SCENES[name]).toBe(Scene);
    }
  });

  it('asks one question in one filled block and leaves the steps plain', async () => {
    await show({ name: 'overview-calm-one' });

    const needsYou = within(await screen.findByRole('region', { name: 'Needs you' }, WAIT));
    needsYou.getByRole('heading', { name: 'Which failures should count toward a stuck delivery?' });
    needsYou.getByText(/^Implementer asks, .*\. The work in payments-api waits for this\.$/);
    expect(document.querySelectorAll('[data-needs-you-rows]')).toHaveLength(1);
    expect(filled()).toEqual([]);
  });

  it('holds five kinds of asks in the same block with one question open', async () => {
    await show({ name: 'overview-calm-five' });

    const needsYou = within(await screen.findByRole('region', { name: 'Needs you' }, WAIT));
    needsYou.getByRole('button', { name: 'Answer: How long do we keep the event ids?' });
    needsYou.getByRole('button', { name: 'Allow and continue' });
    needsYou.getByText('Sign in to id.cascadia.dev');
    expect(needsYou.getAllByRole('radiogroup')).toHaveLength(1);
    expect(filled().length).toBeLessThanOrEqual(1);
  });

  it('fills the first step when nothing waits', async () => {
    await show({ name: 'overview-calm-nothing' });

    expect(screen.queryByRole('region', { name: 'Needs you' })).toBeNull();
    await waitFor(() => expect(filled()).toHaveLength(1), WAIT);
  });

  it('tells once that agents run, under Now and never on a branch', async () => {
    const branches = await show({ name: 'overview-calm-running' });

    const now = within(await screen.findByRole('region', { name: 'Now' }, WAIT));
    now.getByText('Implementer');
    now.getByText('Tester');
    expect(branches.queryByText(/Running/)).toBeNull();
  });

  it('keeps every row and offers one Retry when no pull request can be read', async () => {
    const branches = await show({ name: 'overview-calm-offline' });

    expect(await branches.findAllByRole('button', { name: 'Retry' }, WAIT)).toHaveLength(1);
    expect(
      branches.getAllByRole('button', { name: /, (?:payments-api|notify-relay|ledger-core), / }),
    ).toHaveLength(3);
  });

  it('folds the merged branches of five repositories', async () => {
    const branches = await show({ name: 'overview-calm-repositories' });

    branches.getByRole('button', { name: /show-credit-history, merchant-console, / });
    branches.getByRole('button', { name: /^Show \d more$/ });
  });
});
