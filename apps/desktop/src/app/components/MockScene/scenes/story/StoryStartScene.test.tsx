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
import { BRING_HINTS } from '../../demo/hints/bringHints';
import { StoryStartScene } from './StoryStartScene';
import { STORY_CAST } from './storyCast';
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

const WIZARD = '[aria-label="Goodboy setup"]';
const TASK_ROW = '[role="option"][aria-label^="HBL-412 "]';
const TASK_START = '[data-demo-anchor="task-start"]';
const DRAFT_START = '[data-demo-anchor="draft-start"]:not([disabled])';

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
});

afterEach(() => {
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

const mount = async (): Promise<void> => {
  render(
    <ToastProvider>
      <StoryStartScene />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

type ReportsParams = {
  readonly reports: Array<DemoHintReport>;
};

const startEngine = ({ reports }: ReportsParams): void => {
  engine = createHintEngine({
    store,
    view: window,
    generation: () => 0,
    hintsOf: () => BRING_HINTS,
    onReport: ({ report }) => reports.push(report),
  });
  engine.setTrack({ chapterId: 'bring', settledIds: [], isGuarding: true });
};

const triedOf = ({ reports }: ReportsParams): ReadonlyArray<string> =>
  reports.flatMap((report) => (report.type === 'tried' ? [report.hintId] : []));

describe('the start of the story', () => {
  it('opens on HBL-412 in Tasks with the setup already done', async () => {
    await mount();
    const row = await found({ selector: TASK_ROW });
    await waitFor(() => expect(row.getAttribute('aria-selected')).toBe('true'), { timeout: 10000 });
    await found({ selector: TASK_START });
    expect(document.querySelector(WIZARD)).toBeNull();
    expect(store.getState().workspaces.map((workspace) => workspace.name)).toEqual(['Harborline']);
    expect(store.getState().sessions).toEqual([]);
  }, 40000);

  it('hands HBL-412 over with one Start that moves from the pane to the draft', async () => {
    await mount();
    const reports: Array<DemoHintReport> = [];
    startEngine({ reports });
    const other = await found({ selector: '[role="option"][aria-label^="HBL-409 "]' });
    expect(await visitorClick({ element: other })).toBe(true);
    await found({ selector: TASK_START });
    expect(triedOf({ reports })).toEqual([]);

    await visitorClick({ element: await found({ selector: TASK_START }) });
    expect(triedOf({ reports })).toEqual([]);

    await visitorClick({ element: await found({ selector: DRAFT_START }) });
    await waitFor(() => expect(store.getState().currentSessionId).toBe(STORY_SESSION_ID), {
      timeout: 10000,
    });
    await waitFor(
      () =>
        expect(store.getState().transcripts[STORY_CAST.look.id]?.length ?? 0).toBeGreaterThan(0),
      { timeout: 10000 },
    );
    expect(triedOf({ reports })).toEqual([]);
    await waitFor(
      () => expect((store.getState().sessionOpenQuestions[STORY_SESSION_ID] ?? []).length).toBe(1),
      { timeout: 15000 },
    );
    await waitFor(() => expect(triedOf({ reports })).toEqual(['bring-start']), { timeout: 10000 });
  }, 90000);
});
