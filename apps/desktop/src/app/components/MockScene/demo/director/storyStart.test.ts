// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import type { TurnEvent } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { selectSessionDraft } from '../../../../../store/slices/sessionDraft/selectSessionDraft';
import { sceneInvoke } from '../../../../../test/sceneInvoke';
import { STORY_CAST } from '../../scenes/story/storyCast';
import {
  STORY_ISSUE,
  STORY_LEAD,
  STORY_QUESTION,
  STORY_TASK,
} from '../../scenes/story/storyContent';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID, seedStoryWorld } from '../../scenes/story/storyWorld';
import { WAIT_CAP_MS } from './capCues';
import { demoRuns } from './demoRunRegistry';
import { installStoryStart } from './installStoryStart';

const STORY_BRIEF = [STORY_ISSUE.title, '', STORY_ISSUE.description].join('\n');

let store: StoryStore;
let elapsed = 0;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  elapsed = 0;
  seedStoryWorld({ stage: 'tasks' });
  installStoryStart({ store });
});

afterEach(() => {
  demoRuns.cancelAll();
  vi.useRealTimers();
});

type PlayToParams = {
  readonly ms: number;
};

const playTo = ({ ms }: PlayToParams): void => {
  vi.advanceTimersByTime(ms - elapsed);
  elapsed = ms;
};

const startSession = async () => {
  const workspaceId = store.getState().currentWorkspaceId;
  if (workspaceId === null) {
    throw new Error('no workspace');
  }
  return store.getState().startSessionFromDraft({
    workspaceId,
    start: { kind: 'workflow-run', goal: 'Fix HBL-412', run: async () => undefined },
  });
};

const leadEvents = (): ReadonlyArray<TurnEvent> =>
  store.getState().transcripts[STORY_ROOT_ID] ?? [];

const leadSaid = (): string =>
  leadEvents()
    .flatMap((event) => (event.kind === 'assistant_text' ? [event.delta] : []))
    .join('');

const agentNames = (): ReadonlyArray<string> =>
  (store.getState().sessionPhaseRuns[STORY_SESSION_ID] ?? []).map((agent) => agent.name);

const scout = () =>
  (store.getState().autoTreeViews[STORY_SESSION_ID]?.[0]?.delegations ?? []).find(
    (entry) => entry.childAgentId === STORY_CAST.look.id,
  );

const openQuestions = () => store.getState().sessionOpenQuestions[STORY_SESSION_ID] ?? [];

const shownAgent = () => store.getState().selectedAgentId[STORY_SESSION_ID];

describe('starting the story', () => {
  it('opens one session linked to HBL-412 on the Lead, with the brief and nothing else', async () => {
    const session = await startSession();

    expect(session.id).toBe(STORY_SESSION_ID);
    expect(
      (store.getState().sessionExternalTasks[STORY_SESSION_ID] ?? []).map(
        (task) => task.identifier,
      ),
    ).toEqual(['HBL-412']);
    expect(agentNames()).toEqual(['Lead']);
    expect(leadEvents()).toMatchObject([{ kind: 'user_text', text: STORY_TASK }]);
    expect(shownAgent()).toBe(STORY_ROOT_ID);
    expect(openQuestions()).toHaveLength(0);
  });

  it('lets a Scout look first, then the Lead asks, with the visitor on the chat all the time', async () => {
    await startSession();
    playTo({ ms: 1300 });
    expect(leadSaid()).toBe(STORY_LEAD.first);
    expect(agentNames()).toEqual(['Lead', 'Scout']);
    expect(scout()?.state).toBe('running');
    expect(openQuestions()).toHaveLength(0);
    playTo({ ms: WAIT_CAP_MS });
    expect(scout()?.state).toBe('settled');
    expect(leadSaid()).toBe(`${STORY_LEAD.first}${STORY_LEAD.asking}`);
    expect(openQuestions()).toMatchObject([
      {
        text: STORY_QUESTION.text,
        recommendedAnswer: STORY_QUESTION.recommended,
        createdByAgentId: STORY_ROOT_ID,
        status: 'open',
      },
    ]);
    expect(store.getState().agentTurnState[STORY_ROOT_ID]?.kind).toBe('idle');
    expect(shownAgent()).toBe(STORY_ROOT_ID);
  });

  it('leaves a visitor who left the session where they are', async () => {
    await startSession();
    playTo({ ms: 1300 });
    store.getState().navigate({ to: { at: 'home' } });
    playTo({ ms: WAIT_CAP_MS });

    expect(openQuestions()).toHaveLength(1);
    expect(store.getState().currentSessionId).not.toBe(STORY_SESSION_ID);
  });

  it('stops when the visitor leaves the run', async () => {
    await startSession();
    playTo({ ms: 500 });
    demoRuns.cancelAll();
    playTo({ ms: WAIT_CAP_MS * 3 });

    expect(agentNames()).toEqual(['Lead']);
    expect(openQuestions()).toHaveLength(0);
  });
});

describe('writing the brief of the draft', () => {
  const workspaceId = () => {
    const id = store.getState().currentWorkspaceId;
    if (id === null) {
      throw new Error('no workspace');
    }
    return id;
  };

  const goalOf = (): string =>
    selectSessionDraft({ state: store.getState(), workspaceId: workspaceId() }).workflowGoal;

  const openWithBrief = () => {
    store.getState().patchSessionDraft({
      workspaceId: workspaceId(),
      patch: { workflowGoal: STORY_BRIEF },
    });
    store.getState().openSessionDraft();
  };

  it('opens with an empty box, then fills it in step by step until the brief is complete', () => {
    openWithBrief();
    expect(goalOf()).toBe('');
    playTo({ ms: 99 });
    expect(goalOf()).toBe('');
    playTo({ ms: 100 });
    expect(STORY_BRIEF.startsWith(goalOf())).toBe(true);
    expect(goalOf().length).toBeGreaterThan(0);
    playTo({ ms: 400 });
    expect(goalOf().length).toBeGreaterThan(STORY_BRIEF.split('\n')[0]?.length ?? 0);
    expect(goalOf()).not.toBe(STORY_BRIEF);
    playTo({ ms: 700 });
    expect(goalOf()).toBe(STORY_BRIEF);
  });

  it('stops writing once the visitor presses Start', async () => {
    openWithBrief();
    playTo({ ms: 400 });
    const partial = goalOf();
    await startSession();
    playTo({ ms: 5000 });
    expect(goalOf()).toBe(partial);
  });
});
