// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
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
import { STORY_TASK_COUNT } from './storyTasks';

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
const CODEX_SIGN_IN = '[data-step="agents"] [data-demo-anchor="setup-agent-signin"]';
const AGENTS_CONTINUE = '[data-step="agents"] [data-demo-anchor="setup-continue"]';
const WORKSPACE_CREATE =
  '[data-step="workspace"] [data-demo-anchor="setup-create"]:not([disabled])';
const LINEAR_CONNECT = '[data-step="tools"] button[aria-label="Connect Linear"]';
const TASK_ROW = '[role="option"][aria-label^="HBL-412 "]';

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

describe('the setup group', () => {
  it('sets up Harborline in three presses and lands on HBL-412 in Tasks', async () => {
    render(
      <ToastProvider>
        <StoryBringScene />
      </ToastProvider>,
    );
    await act(async () => undefined);
    const reports: Array<DemoHintReport> = [];
    startEngine({ reports });

    expect(await visitorClick({ element: await found({ selector: AGENTS_CONTINUE }) })).toBe(true);
    await visitorClick({ element: await found({ selector: CODEX_SIGN_IN }) });
    await waitFor(() => expect(triedOf({ reports })).toEqual(['setup-agents']), {
      timeout: 10000,
    });

    await visitorClick({ element: await found({ selector: WORKSPACE_CREATE }) });
    await waitFor(() => expect(triedOf({ reports })).toEqual(['setup-agents', 'setup-create']), {
      timeout: 10000,
    });
    expect(store.getState().workspaces.map((workspace) => workspace.name)).toEqual(['Harborline']);

    await visitorClick({ element: await found({ selector: LINEAR_CONNECT }) });
    await waitFor(
      () => expect(triedOf({ reports })).toEqual(['setup-agents', 'setup-create', 'setup-linear']),
      { timeout: 30000 },
    );
    expect(document.querySelector(WIZARD)).toBeNull();
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(STORY_TASK_COUNT);
    await waitFor(() =>
      expect(document.querySelector(TASK_ROW)?.getAttribute('aria-selected')).toBe('true'),
    );
    expect(store.getState().sessions).toEqual([]);
  }, 90000);

  it('points back to Continue when Escape returns the wizard to Agents', async () => {
    render(
      <ToastProvider>
        <StoryBringScene />
      </ToastProvider>,
    );
    await act(async () => undefined);
    const reports: Array<DemoHintReport> = [];
    startEngine({ reports });

    await visitorClick({ element: await found({ selector: CODEX_SIGN_IN }) });
    await found({ selector: WORKSPACE_CREATE });
    await act(async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    const back = await found({ selector: `${AGENTS_CONTINUE}:not([disabled])` });
    expect(await visitorClick({ element: back })).toBe(false);
    expect(await found({ selector: WORKSPACE_CREATE })).not.toBeNull();
    expect(triedOf({ reports })).toEqual(['setup-agents']);
  }, 90000);
});
