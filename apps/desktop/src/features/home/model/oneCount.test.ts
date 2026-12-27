import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type OpenQuestionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  harborline,
  openQuestionFor,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../workspace/testing/sessionColumn';
import { needsMeAnswerOf } from '../../commands/answers/needsMeAnswerOf';
import { needsYouOf } from '../../board/needsYou/needsYouOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { waitingSentenceOf } from './waitingSentenceOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());

const asking = sessionOf({ goal: 'Correct the rounding of the payments' });
let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedColumn({ store, sessions: [asking], mounts: [[asking, paymentsApi]] });
  const question = openQuestionFor({ sessionId: asking.id });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    sessionOpenQuestions: {
      [asking.id]: [
        question,
        { ...question, id: brandId<OpenQuestionId>({ value: 'question-two' }) },
      ],
    },
  });
});

describe('one agent that asks two things', () => {
  it('is the same number of things on Home and in the answer of Fido', () => {
    const state = store.getState();
    const { cards } = needsYouOf({
      sessions: [asking],
      infos: stageInfosOf({ state, sessions: [asking] }),
      openQuestions: state.sessionOpenQuestions,
    });
    const home = waitingSentenceOf({ count: cards.length, isKnown: true, hasSessions: true })
      .map((part) => part.text)
      .join('');

    expect(home).toBe('One thing waits for you.');
    expect(needsMeAnswerOf({ state, now: Date.now() }).headline).toBe('1 thing needs you');
  });
});
