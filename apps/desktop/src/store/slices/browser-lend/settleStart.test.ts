// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import {
  registerDelegationDecisionPort,
  type DelegationDecisionPort,
} from '../../../features/auto/delegationDecisionPort';
import { READ_ONLY_FACTS } from '../../../__tests__/helpers/lendFixtures';
import {
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';
import { settleStart } from './settleStart';
import type { BrowserLend, BrowserStart } from './types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

type Decision = Awaited<ReturnType<DelegationDecisionPort>>;

type RoundParams = {
  readonly delegationId: string;
  readonly generation: number;
};

const SESSION = nextSessionId();
const SITE = 'https://analytics.acme.test';
const TAB = 'live-1';

let store: StoryStore;
let answer: (decision: Decision) => void;
let settled: Promise<void>;

const startOf = ({ delegationId, generation }: RoundParams): BrowserStart => ({
  delegationId,
  url: `${SITE}/`,
  site: SITE,
  by: 'hand',
  isCovered: false,
  step: 'waiting',
  tabId: TAB,
  generation,
  error: null,
});

const readyOf = ({ generation }: Pick<RoundParams, 'generation'>): BrowserLend => ({
  tabId: TAB,
  sessionId: SESSION,
  origin: SITE,
  ...READ_ONLY_FACTS,
  canAct: true,
  isReady: true,
  generation,
});

const takeBacks = () =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'browser_tab_take_back');

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ browser_tab_take_back: null });
  registerDelegationDecisionPort({
    port: () =>
      new Promise<Decision>((resolve) => {
        answer = resolve;
      }),
  });
  store.setState({
    loadAutoTrees: async () => undefined,
    browserStarts: { [SESSION]: startOf({ delegationId: 'first', generation: 1 }) },
    browserLends: { [SESSION]: { [TAB]: readyOf({ generation: 1 }) } },
  });
  settled = settleStart({ set: store.setState, get: store.getState })({ sessionId: SESSION });
});

afterEach(() => registerDelegationDecisionPort({ port: null }));

describe('the answer to a start of browser work', () => {
  it.each(['refused', 'lost'] as const)(
    'takes the tab back when the start is still its own: %s',
    async (decision) => {
      answer(decision);
      await settled;

      expect(takeBacks()).toHaveLength(1);
    },
  );

  it.each([
    ['refused', 'second'],
    ['lost', 'second'],
    ['refused', 'first'],
    ['lost', 'first'],
  ] as const)(
    'leaves a newer lend of the tab alone when %s lands late, asked again by the %s card',
    async (decision, delegationId) => {
      const next = startOf({ delegationId, generation: 2 });
      store.setState({
        browserStarts: { [SESSION]: next },
        browserLends: { [SESSION]: { [TAB]: { ...readyOf({ generation: 2 }), isReady: false } } },
      });

      answer(decision);
      await settled;

      expect(takeBacks()).toHaveLength(0);
      expect(store.getState().browserStarts[SESSION]).toEqual(next);
      expect(store.getState().browserLends[SESSION]?.[TAB]?.generation).toBe(2);
    },
  );
});
