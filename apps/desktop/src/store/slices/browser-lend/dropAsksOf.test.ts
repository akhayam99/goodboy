// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type AgentId } from '@goodboy/types';
import { aView, FIXTURE_SESSION } from '../../../features/auto/testing/autoViewFixtures';
import {
  aBrowserDelegation,
  STEP_LEND,
  STEP_TAB,
} from '../../../features/auto/testing/browserStepFixtures';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { dropAsksOf } from './dropAsksOf';
import type { BrowserLend, LendOutcome } from './types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

const ASK = {
  id: 'ask-1',
  kind: 'click',
  label: 'Delete',
  text: null,
  askedAt: 1,
  also: null,
  to: null,
  moreFields: 0,
  isReplacing: false,
  because: null,
  fields: [],
} as const satisfies BrowserLend['ask'];

type SetupParams = {
  readonly state: AutoDelegation['state'];
  readonly ask: BrowserLend['ask'];
};

let store: StoryStore;

const setup = ({ state, ask }: SetupParams) => {
  const delegation = aBrowserDelegation({ state });
  const answerBrowserAsk = vi.fn(async (): Promise<LendOutcome> => ({ kind: 'done' }));
  const view = aView({ phase: 'waiting', delegations: [delegation] });
  store.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    browserLends: { [FIXTURE_SESSION]: { [STEP_TAB]: { ...STEP_LEND, ask } } },
    answerBrowserAsk,
  });
  return { get: store.getState, answerBrowserAsk, agentId: delegation.childAgentId };
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const OTHER = brandId<AgentId>({ value: 'agent-other' });
const NO = { tabId: STEP_TAB, sessionId: FIXTURE_SESSION, askId: 'ask-1', isAllowed: false };

describe('Stop on an agent with an open question', () => {
  it('answers no for the agent that asked', async () => {
    const { get, answerBrowserAsk, agentId } = setup({ state: 'running', ask: ASK });
    await dropAsksOf({ get, sessionId: FIXTURE_SESSION, agentId });
    expect(answerBrowserAsk).toHaveBeenCalledExactlyOnceWith(NO);
  });

  it('leaves the question of another agent that is still at work', async () => {
    const { get, answerBrowserAsk } = setup({ state: 'paused', ask: ASK });
    await dropAsksOf({ get, sessionId: FIXTURE_SESSION, agentId: OTHER });
    expect(answerBrowserAsk).not.toHaveBeenCalled();
  });

  it('answers no for a question whose agent is over, and nothing when none is open', async () => {
    const over = setup({ state: 'settled', ask: ASK });
    await dropAsksOf({ get: over.get, sessionId: FIXTURE_SESSION, agentId: OTHER });
    expect(over.answerBrowserAsk).toHaveBeenCalledExactlyOnceWith(NO);

    const quiet = setup({ state: 'running', ask: null });
    await dropAsksOf({ get: quiet.get, sessionId: FIXTURE_SESSION, agentId: quiet.agentId });
    expect(quiet.answerBrowserAsk).not.toHaveBeenCalled();
  });
});
