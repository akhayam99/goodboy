// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { sceneInvoke } from '../../../../../test/sceneInvoke';
import { STORY_QUESTION } from '../../scenes/story/storyContent';
import {
  STORY_PLANNER_ID,
  STORY_ROOT_ID,
  STORY_SESSION_ID,
  seedStoryWorld,
} from '../../scenes/story/storyWorld';
import { turnAgentsOf } from '../../../../../features/auto/chat/turnAgentsOf';
import { DEMO_REPLIES } from './demoReplies';
import { WAIT_CAP_MS } from './capCues';
import { createReplyRuns } from './createReplyRuns';
import { createSimulatedAnswer } from './createSimulatedAnswer';
import { createSimulatedSend } from './createSimulatedSend';
import { demoRuns } from './demoRunRegistry';
import { DEMO_TIMELINES } from './demoTimelines';
import { installStoryFlow } from './installStoryFlow';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seedStoryWorld({ stage: 'tasks' });
  installStoryFlow({ store });
});

afterEach(() => {
  demoRuns.cancelAll();
  vi.useRealTimers();
});

const GENERIC_PLAN_WAIT_MS = 20000;

const installGenericBackends = (): void => {
  const now = () => nowIso({});
  const runs = createReplyRuns();
  store.setState({
    sendTurn: createSimulatedSend({
      store,
      reply: DEMO_REPLIES.generic,
      now,
      shouldClearDraft: true,
      runs,
    }),
    answerOpenQuestions: createSimulatedAnswer({
      store,
      send: createSimulatedSend({
        store,
        reply: DEMO_REPLIES.answer,
        now,
        shouldClearDraft: false,
        runs,
      }),
      now,
    }),
  });
};

const answerTheQuestion = async (): Promise<void> => {
  const workspaceId = store.getState().currentWorkspaceId;
  if (workspaceId === null) {
    throw new Error('no workspace');
  }
  await store.getState().startSessionFromDraft({
    workspaceId,
    start: { kind: 'workflow-run', goal: 'Fix HBL-412', run: async () => undefined },
  });
  vi.advanceTimersByTime(WAIT_CAP_MS);
  const [question] = store.getState().sessionOpenQuestions[STORY_SESSION_ID] ?? [];
  if (question === undefined) {
    throw new Error('no question');
  }
  await store
    .getState()
    .answerOpenQuestions(
      STORY_SESSION_ID,
      [{ id: question.id, text: question.text, answer: STORY_QUESTION.recommended }],
      STORY_PLANNER_ID,
    );
};

const plans = () => store.getState().sessionPlans[STORY_SESSION_ID] ?? [];

describe('the story-start frame that the direction chapter carries on', () => {
  it('has a timeline that installs the story flow after the director sets its own backends', () => {
    expect(DEMO_TIMELINES.get('story-start')).toBeDefined();
  });

  it('still writes the plan after the director replaced the answer backend', async () => {
    installGenericBackends();
    DEMO_TIMELINES.get('story-start')?.({ state: store.getState() })?.setup?.({ store });
    await answerTheQuestion();
    vi.advanceTimersByTime(WAIT_CAP_MS);
    expect(plans()).toHaveLength(1);
  });

  it('writes no plan when the generic answer backend is left in place', async () => {
    installGenericBackends();
    await answerTheQuestion();
    vi.advanceTimersByTime(GENERIC_PLAN_WAIT_MS);
    expect(plans()).toHaveLength(0);
  });

  it('puts the planner card after the Lead brief, so a handoff never lands above what is read', async () => {
    const workspaceId = store.getState().currentWorkspaceId;
    if (workspaceId === null) {
      throw new Error('no workspace');
    }
    await store.getState().startSessionFromDraft({
      workspaceId,
      start: { kind: 'workflow-run', goal: 'Fix HBL-412', run: async () => undefined },
    });
    const brief = store.getState().transcripts[STORY_ROOT_ID]?.[0];
    if (brief === undefined || !('at' in brief)) {
      throw new Error('no brief');
    }
    expect(store.getState().autoTreeViews?.[STORY_SESSION_ID]?.[0]?.delegations).toEqual([]);
    vi.advanceTimersByTime(WAIT_CAP_MS * 4);
    const view = store.getState().autoTreeViews?.[STORY_SESSION_ID]?.[0];
    if (view === undefined) {
      throw new Error('no view');
    }
    expect(view.delegations.length).toBeGreaterThan(0);
    const cards = turnAgentsOf({ view });
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.beforeMs).toBeGreaterThan(Date.parse(brief.at));
    }
  });
});
