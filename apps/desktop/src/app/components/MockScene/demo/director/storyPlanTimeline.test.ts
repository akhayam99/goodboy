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
import { sceneInvoke } from '../../../../../test/sceneInvoke';
import { turnAgentsOf } from '../../../../../features/auto/chat/turnAgentsOf';
import { STORY_ROOT_ID, STORY_SESSION_ID, seedStoryWorld } from '../../scenes/story/storyWorld';
import { WAIT_CAP_MS } from './capCues';
import { demoRuns } from './demoRunRegistry';
import { APPROVAL_PREFIX } from './approvalPrefix';
import { applyStoryAnswer } from './applyStoryAnswer';
import { installStoryPlan } from './installStoryPlan';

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
  seedStoryWorld({ stage: 'asking' });
  applyStoryAnswer();
  installStoryPlan({ store });
});

afterEach(() => {
  demoRuns.cancelAll();
  vi.useRealTimers();
});

const leadEvents = () => store.getState().transcripts[STORY_ROOT_ID] ?? [];

const cardTimesOf = (): ReadonlyArray<number> => {
  const view = store.getState().autoTreeViews?.[STORY_SESSION_ID]?.[0];
  if (view === undefined) {
    throw new Error('no view');
  }
  return turnAgentsOf({ view }).map((card) => card.beforeMs);
};

const timeOf = (event: { readonly at?: string }): number => Date.parse(event.at ?? '');

describe('the story-plan transcript order', () => {
  it('puts the Plan card after the Lead reply and the Build card after the approval', async () => {
    vi.advanceTimersByTime(WAIT_CAP_MS);
    const brief = leadEvents().find((event) => event.kind === 'user_text');
    const reply = leadEvents().find((event) => event.kind === 'assistant_text');
    if (brief === undefined || reply === undefined) {
      throw new Error('no brief or reply');
    }
    const [planCard] = cardTimesOf();
    expect(planCard).toBeGreaterThan(timeOf(reply));
    expect(timeOf(reply)).toBeGreaterThanOrEqual(timeOf(brief));
    await store.getState().sendTurn({
      sessionId: STORY_SESSION_ID,
      agentId: STORY_ROOT_ID,
      content: `${APPROVAL_PREFIX}1.`,
    });
    vi.advanceTimersByTime(WAIT_CAP_MS * 4);
    const approval = leadEvents().find(
      (event) => event.kind === 'user_text' && event.text.startsWith(APPROVAL_PREFIX),
    );
    if (approval === undefined) {
      throw new Error('no approval');
    }
    const times = cardTimesOf();
    expect(times).toHaveLength(2);
    expect(times[0]).toBe(planCard);
    expect(timeOf(approval)).toBeGreaterThan(planCard ?? 0);
    expect(times[1]).toBeGreaterThan(timeOf(approval));
  });
});
