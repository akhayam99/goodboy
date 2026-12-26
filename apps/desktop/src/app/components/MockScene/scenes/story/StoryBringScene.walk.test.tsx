// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { createHintEngine, type HintEngine } from '../../demo/director/createHintEngine';
import type { DemoHintReport } from '../../demo/director/demoProtocol';
import { demoRuns } from '../../demo/director/demoRunRegistry';
import { SETUP_HINTS } from '../../demo/hints/setupHints';
import { StoryBringScene } from './StoryBringScene';
import { storyProvidersOf } from './storyProvidersOf';
import { STORY_SESSION_ID } from './storySessionId';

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

const CONTROL_BOX = new DOMRect(40, 40, 120, 32);
const WIZARD = '[aria-label="Goodboy setup"]';
const USE = '[data-demo-anchor="setup-use"]:not([disabled])';
const LINEAR = 'button[aria-label="Connect Linear"]';
const START = '[data-demo-anchor="setup-first-start"]:not([disabled])';

let stopWatching: () => void = () => undefined;
let store: StoryStore;
let engine: HintEngine | null = null;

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
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(CONTROL_BOX);
});

afterEach(() => {
  stopWatching();
  vi.restoreAllMocks();
  demoRuns.cancelAll();
  engine?.dispose();
  engine = null;
  cleanup();
  clearSceneInvoke();
});

type FindParams = {
  readonly selector: string;
};

const found = async ({ selector }: FindParams): Promise<Element> =>
  waitFor(
    () => {
      const element = document.querySelector(selector);
      if (element === null) {
        throw new Error(`no ${selector}`);
      }
      return element;
    },
    { timeout: 10000 },
  );

type ClickParams = {
  readonly element: Element;
};

const visitorClick = async ({ element }: ClickParams): Promise<boolean> => {
  await act(async () => {
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
  });
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'isTrusted', { value: true });
  await act(async () => {
    element.dispatchEvent(event);
  });
  return event.defaultPrevented;
};

type ReportsParams = {
  readonly reports: Array<DemoHintReport>;
};

const startEngine = ({ reports }: ReportsParams): void => {
  engine = createHintEngine({
    store,
    view: window,
    generation: () => 0,
    hintsOf: () => SETUP_HINTS,
    onReport: ({ report }) => reports.push(report),
  });
  engine.setTrack({ chapterId: 'setup', settledIds: [], isGuarding: true });
};

const triedOf = ({ reports }: ReportsParams): ReadonlyArray<string> =>
  reports.flatMap((report) => (report.type === 'tried' ? [report.hintId] : []));

const STEPS = ['pick-agent', 'use-workspace', 'connect-tool', 'start'];

const PICKS = [
  { name: 'Claude', id: 'anthropic', other: 'codex' },
  { name: 'Codex', id: 'codex', other: 'anthropic' },
  { name: 'Cursor', id: 'cursor', other: 'anthropic' },
] as const;

const watchDemoClicks = (): { readonly count: () => number } => {
  let clicks = 0;
  const onClick = (event: MouseEvent) => {
    if (!event.isTrusted) {
      clicks += 1;
    }
  };
  document.addEventListener('click', onClick, true);
  stopWatching = () => document.removeEventListener('click', onClick, true);
  return { count: () => clicks };
};

type TryParams = ReportsParams & {
  readonly count: number;
};

const tryUntil = async ({ reports, count }: TryParams) =>
  waitFor(() => expect(triedOf({ reports })).toEqual(STEPS.slice(0, count)), { timeout: 30000 });

describe('the setup group', () => {
  it.each(PICKS)(
    'goes from the pick of $name to the question of the Lead in four presses',
    async ({ name, id, other }) => {
      const demoClicks = watchDemoClicks();
      render(
        <ToastProvider>
          <StoryBringScene />
        </ToastProvider>,
      );
      await act(async () => undefined);
      const reports: Array<DemoHintReport> = [];
      startEngine({ reports });

      const agent = await screen.findByRole(
        'button',
        { name: new RegExp(`^${name}`) },
        { timeout: 10000 },
      );
      expect(await visitorClick({ element: agent })).toBe(false);
      await tryUntil({ reports, count: 1 });
      await visitorClick({ element: await found({ selector: USE }) });
      await tryUntil({ reports, count: 2 });
      await visitorClick({ element: await found({ selector: LINEAR }) });
      await tryUntil({ reports, count: 3 });
      await visitorClick({ element: await found({ selector: START }) });
      await tryUntil({ reports, count: 4 });

      await waitFor(() => expect(document.querySelector(WIZARD)).toBeNull(), { timeout: 10000 });
      expect(store.getState().currentSessionId).toBe(STORY_SESSION_ID);
      expect(storyProvidersOf({ state: store.getState() })).toEqual({ first: id, next: other });
      expect(demoClicks.count()).toBe(0);
    },
    120000,
  );

  it('stops a press on a later step', async () => {
    render(
      <ToastProvider>
        <StoryBringScene />
      </ToastProvider>,
    );
    await act(async () => undefined);
    const reports: Array<DemoHintReport> = [];
    startEngine({ reports });
    await screen.findByRole('button', { name: /^Claude/ }, { timeout: 10000 });

    const later = screen.getByRole('button', { name: 'Set up later' });
    expect(await visitorClick({ element: later })).toBe(true);
    expect(triedOf({ reports })).toEqual([]);
  }, 60000);
});
