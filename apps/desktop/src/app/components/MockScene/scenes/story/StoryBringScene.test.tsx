// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { StoryBringScene } from './StoryBringScene';
import { demoRuns } from '../../demo/director/demoRunRegistry';
import { STORY_TASK } from './storyContent';
import { STORY_EXAMPLE_KEY } from './storyTasks';
import { storyBringAnswer } from './storyBringIpc';

const OPEN_BUDGET = {
  remainingUsd: null,
  pct: 0,
  exceeded: false,
  overThreshold: false,
  spentUsd: 0,
  capUsd: null,
  thresholdPct: null,
  windowStartMs: 0,
  windowEndMs: 0,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (command === 'check_provider_budget') {
      return Promise.resolve(OPEN_BUDGET);
    }
    if (command === 'worktree_remote_url') {
      return Promise.resolve(null);
    }
    return sceneInvoke({ command: String(command), args });
  });
  store.setState({ loadProjectGitStatus: async () => undefined });
});

afterEach(() => {
  demoRuns.cancelAll();
  cleanup();
  clearSceneInvoke();
});

const mount = async (): Promise<void> => {
  render(
    <ToastProvider>
      <StoryBringScene />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

type AnchorParams = {
  readonly selector: string;
};

const anchorOf = ({ selector }: AnchorParams): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) {
    throw new Error(`no ${selector}`);
  }
  return element;
};

const found = async ({ selector }: AnchorParams): Promise<HTMLElement> =>
  waitFor(() => anchorOf({ selector }), { timeout: 10000 });

const WIZARD = '[aria-label="Goodboy setup"]';
const LINEAR_FRAME = 'section[aria-label="Connect Linear"]';

const hasLinear = (): boolean =>
  Object.values(store.getState().workspaceIntegrations)
    .flat()
    .some((binding) => binding.provider === 'linear');

type PressParams = {
  readonly name: string | RegExp;
};

const press = async ({ name }: PressParams): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name }, { timeout: 10000 }));
};

type CheckParams = {
  readonly token: string;
};

const checkKey = ({ token }: CheckParams): Promise<unknown> =>
  Promise.resolve().then(() =>
    storyBringAnswer({
      command: 'linear_key_proof',
      payload: { token },
      isLanded: false,
    }),
  );

describe('the setup scene', () => {
  it('asks who works first among three ready agents, with nobody marked and no workspace', async () => {
    await mount();
    await screen.findByText('Three agents are ready. Who works first?', undefined, {
      timeout: 10000,
    });
    for (const name of ['Claude', 'Codex', 'Cursor']) {
      screen.getByRole('button', { name: new RegExp(`^${name}`) });
    }
    expect(screen.queryByRole('radio')).toBeNull();
    expect(store.getState().workspaces).toEqual([]);
  });

  it('makes Harborline from the three repositories the search finds', async () => {
    await mount();
    await press({ name: /^Claude/ });
    await press({ name: /^Use Harborline/ });
    await screen.findByText('Harborline is your workspace', undefined, { timeout: 10000 });
    const names = store.getState().projects.map((project) => project.name);
    expect(Array.from(new Set(names)).sort()).toEqual([
      'ledger-core',
      'notify-relay',
      'payments-api',
    ]);
  }, 40000);

  it('brings the example key once, connects Linear through the real check and writes the task', async () => {
    await mount();
    await press({ name: /^Claude/ });
    await press({ name: /^Use Harborline/ });
    await press({ name: 'Connect Linear' });
    await found({ selector: LINEAR_FRAME });
    expect(hasLinear()).toBe(false);
    await waitFor(() => expect(hasLinear()).toBe(true), { timeout: 12000 });
    const binding = Object.values(store.getState().workspaceIntegrations)
      .flat()
      .find((entry) => entry.provider === 'linear');
    expect(binding?.config).toMatchObject({
      workspaceUrlKey: 'harborline',
      viewerName: 'Dana R.',
    });
    await waitFor(
      () =>
        expect(screen.getByRole('textbox', { name: 'Your task' })).toHaveProperty(
          'value',
          STORY_TASK,
        ),
      { timeout: 10000 },
    );
    expect(store.getState().sessions).toEqual([]);
  }, 60000);

  it('refuses any other key with the real error', async () => {
    await expect(checkKey({ token: 'lin_api_not_the_example_key' })).rejects.toBeDefined();
    await expect(checkKey({ token: STORY_EXAMPLE_KEY })).resolves.toMatchObject({
      viewer: { name: 'Dana R.' },
    });
  }, 10000);

  it('opens the setup again when the visitor presses Set up later', async () => {
    await mount();
    await press({ name: 'Set up later' });
    await waitFor(() => expect(document.querySelector(WIZARD)).toBeNull(), { timeout: 5000 });
    await found({ selector: WIZARD });
    expect(store.getState().sessions).toEqual([]);
  }, 60000);
});
