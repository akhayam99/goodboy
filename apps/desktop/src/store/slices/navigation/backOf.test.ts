// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
  type WorkspaceId,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import { FIXTURE_ROOT } from '../../../features/auto/testing/autoViewFixtures';
import { AT, gDelegation, gView } from '../../../features/auto/testing/runGraphFixtures';
import type { AppStore } from '../../store';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../storyHarness';
import { createDrawerSlice } from '../drawer';
import { createNavigationSlice } from '.';
import { backOf } from './backOf';
import { captureWindowLocation } from './captureWindowLocation';
import { pageWordOf } from './pageWordOf';
import { HOME_PLACE, agentPlace, branchPlace, sessionPlace } from './place';
import { EMPTY_FOCUS, HISTORY_LIMIT, type Place } from './types';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const RELAY = brandId<SessionId>({ value: 'session-notify-relay' });
const LEAD = FIXTURE_ROOT;
const BUILDER = brandId<AgentId>({ value: 'agent-builder' });
const HELPER = brandId<AgentId>({ value: 'agent-helper' });
const PLAN = brandId<ArtifactId>({ value: 'artifact-plan' });
const WORKTREE = '/work/ledger-core';

const MOUNT: SessionProjectMount = {
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  sessionId: LEDGER,
  projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
  mountName: 'ledger-core',
  worktreePath: WORKTREE,
  lastWorktreePath: null,
  repoRoot: '/repo/ledger-core',
  branch: 'ak/settlement-batch',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const windowStore = () =>
  create<AppStore>()((set, get) => ({
    ...useAppStore.getInitialState(),
    currentWorkspaceId: WS,
    currentSessionId: null,
    sessions: [aSession({ id: LEDGER }), aSession({ id: RELAY })],
    navigation: {},
    appStudio: null,
    drawer: null,
    sessionProjectMounts: { [LEDGER]: [MOUNT] },
    sessionPhaseRuns: {
      [LEDGER]: [
        anAgent({ id: LEAD, sessionId: LEDGER, kind: 'auto', name: 'Lead' }),
        anAgent({
          id: BUILDER,
          sessionId: LEDGER,
          kind: 'implementer',
          name: 'Implementer',
          parentAgentId: LEAD,
        }),
        anAgent({
          id: HELPER,
          sessionId: LEDGER,
          kind: 'scout',
          name: 'Scout',
          parentAgentId: BUILDER,
        }),
      ],
      [RELAY]: [],
    },
    autoTreeViews: {
      [LEDGER]: [
        gView({ delegations: [gDelegation({ key: 'builder', role: 'implementer', at: AT + 1 })] }),
      ],
    },
    setCurrentSession: async (id: SessionId | null) => {
      set((state) => ({
        currentSessionId: id,
        activeLens: id === null ? state.activeLens : { ...state.activeLens, [id]: null },
      }));
    },
    selectAgent: async (sessionId: SessionId, agentId: AgentId) => {
      set((state) => ({ selectedAgentId: { ...state.selectedAgentId, [sessionId]: agentId } }));
    },
    ...createNavigationSlice({ set, get }),
    ...createDrawerSlice({ set, get }),
  }));

type Store = ReturnType<typeof windowStore>;

type StoreParams = {
  readonly store: Store;
};

type SessionParams = StoreParams & {
  readonly sessionId?: SessionId;
};

const OVERVIEW = sessionPlace({ sessionId: LEDGER });
const RUNS = sessionPlace({ sessionId: LEDGER, lens: 'workflows' });
const LEAD_PAGE = sessionPlace({ sessionId: LEDGER, lens: 'workflows', agentId: LEAD });
const BUILDER_PAGE = sessionPlace({ sessionId: LEDGER, lens: 'workflows', agentId: BUILDER });
const HELPER_PAGE = sessionPlace({ sessionId: LEDGER, lens: 'workflows', agentId: HELPER });
const BRANCH_WORK = branchPlace({ sessionId: LEDGER, mountPath: WORKTREE, tab: 'work' });
const PLAN_PAGE = sessionPlace({
  sessionId: LEDGER,
  lens: 'plans',
  target: { kind: 'artifact', artifactId: PLAN },
});

const locationOf = ({ store }: StoreParams) => captureWindowLocation({ state: store.getState() });

const placeOf = ({ store }: StoreParams): Place => locationOf({ store }).place;

const wordOf = ({ store, sessionId = LEDGER }: SessionParams): string | null =>
  backOf({ state: store.getState(), sessionId })?.word ?? null;

const landingWordOf = ({ store }: StoreParams): string | null => {
  const place = placeOf({ store });
  return place.at === 'session' ? pageWordOf({ state: store.getState(), place }) : null;
};

type VisitParams = StoreParams & {
  readonly places: ReadonlyArray<Place>;
};

const visit = ({ store, places }: VisitParams): void => {
  places.forEach((to) => store.getState().navigate({ to }));
};

const splitOf = ({ store }: StoreParams): void => {
  store.setState({
    shellStage: {
      [WS]: {
        kind: 'split',
        axis: 'row',
        weights: [1, 1],
        children: [
          { kind: 'leaf', id: LEDGER },
          { kind: 'leaf', id: RELAY },
        ],
      },
    },
  });
};

describe('back goes to the page before, in this session', () => {
  it('goes from a card in the Lead chat back to the Lead, at the card', () => {
    const store = windowStore();
    visit({ store, places: [OVERVIEW, LEAD_PAGE] });
    store.getState().amendFocus({ patch: { scroll: { chat: 840 } } });
    store.getState().navigate({ to: agentPlace({ sessionId: LEDGER, agentId: BUILDER }) });

    expect(wordOf({ store })).toBe('Lead');
    store.getState().up();

    expect(placeOf({ store })).toEqual(LEAD_PAGE);
    expect(locationOf({ store }).focus.scroll).toEqual({ chat: 840 });
    expect(store.getState().navigation[WS]?.entries).toHaveLength(4);
  });

  it('goes from the run list of a branch back to its Work section, at the row', () => {
    const store = windowStore();
    visit({ store, places: [OVERVIEW, BRANCH_WORK] });
    store.getState().amendFocus({ patch: { returnRows: { 'branch.work': LEAD } } });
    visit({ store, places: [LEAD_PAGE, BUILDER_PAGE] });

    expect(wordOf({ store })).toBe('Lead');
    store.getState().up();
    expect(wordOf({ store })).toBe('Branch');
    store.getState().up();

    expect(placeOf({ store })).toMatchObject({
      view: { target: { kind: 'branch', mountPath: WORKTREE, tab: 'work' } },
    });
    expect(locationOf({ store }).focus.returnRows).toEqual({ 'branch.work': LEAD });
  });

  it('returns with Forward to the page it left', () => {
    const store = windowStore();
    visit({ store, places: [LEAD_PAGE, BUILDER_PAGE] });

    store.getState().up();
    store.getState().forward();

    expect(placeOf({ store })).toEqual(BUILDER_PAGE);
  });

  it('leaves a branch page in one step whatever section and thread were open', () => {
    const store = windowStore();
    visit({
      store,
      places: [
        RUNS,
        BRANCH_WORK,
        branchPlace({ sessionId: LEDGER, mountPath: WORKTREE, threadId: 'thread-1' }),
      ],
    });

    expect(wordOf({ store })).toBe('Runs');
    store.getState().up();

    expect(placeOf({ store })).toEqual(RUNS);
  });
});

describe('back without a page before goes to the parent', () => {
  it.each([
    { name: 'an agent', page: BUILDER_PAGE, word: 'Lead', parent: LEAD_PAGE },
    { name: 'a Lead', page: LEAD_PAGE, word: 'Overview', parent: OVERVIEW },
    { name: 'a sub agent', page: HELPER_PAGE, word: 'Implementer 1', parent: BUILDER_PAGE },
  ])('from Home into $name says $word, and the bar arrow goes Home', ({ page, word, parent }) => {
    const store = windowStore();
    visit({ store, places: [HOME_PLACE, page] });

    expect(wordOf({ store })).toBe(word);
    store.getState().up();
    expect(placeOf({ store })).toEqual(parent);

    store.getState().back();
    expect(placeOf({ store })).toEqual(HOME_PLACE);
    store.getState().forward();
    store.getState().forward();
    expect(placeOf({ store })).toEqual(page);
  });

  it('after a restart an agent goes to its Lead', async () => {
    const store = windowStore();
    await store.getState().restoreLocation({
      location: { workspaceId: WS, place: BUILDER_PAGE, studio: null, focus: EMPTY_FOCUS },
    });

    expect(wordOf({ store })).toBe('Lead');
    store.getState().up();
    expect(placeOf({ store })).toEqual(LEAD_PAGE);
  });

  it('says no word before the agents of the session are read', () => {
    const store = windowStore();
    visit({ store, places: [BUILDER_PAGE] });
    store.setState({ sessionPhaseRuns: {} });

    expect(backOf({ state: store.getState(), sessionId: LEDGER })).toMatchObject({ word: null });
    store.getState().up();
    expect(placeOf({ store })).toEqual(BUILDER_PAGE);
  });

  it('a second window reads its own pages only', () => {
    const first = windowStore();
    const second = windowStore();
    visit({ store: first, places: [RUNS, BUILDER_PAGE] });
    visit({ store: second, places: [BUILDER_PAGE] });

    expect(wordOf({ store: first })).toBe('Runs');
    expect(wordOf({ store: second })).toBe('Lead');
  });

  it('does not count a page seen before another session', () => {
    const store = windowStore();
    visit({
      store,
      places: [OVERVIEW, RUNS, sessionPlace({ sessionId: RELAY }), BUILDER_PAGE],
    });

    expect(wordOf({ store })).toBe('Lead');
  });

  it.each([
    {
      name: 'a file in Changes',
      focus: { kind: 'branch', path: 'src/ledger.ts' } as const,
      word: 'Changes',
      tab: 'files',
    },
    {
      name: 'a commit',
      focus: { kind: 'commit', sha: 'a1b2c3d', path: null } as const,
      word: 'Branch',
      tab: 'commits',
    },
  ])('from $name says $word', ({ focus, word, tab }) => {
    const store = windowStore();
    visit({
      store,
      places: [branchPlace({ sessionId: LEDGER, mountPath: WORKTREE, tab: 'files', focus })],
    });

    expect(wordOf({ store })).toBe(word);
    store.getState().up();
    expect(placeOf({ store })).toMatchObject({ view: { target: { tab, focus: null } } });
  });

  it('from an artifact says Artifacts, with its conversation open too', () => {
    const store = windowStore();
    visit({ store, places: [PLAN_PAGE] });
    store.setState({
      selectedAgentId: { [LEDGER]: BUILDER },
      artifactConversationAgentId: { [LEDGER]: BUILDER },
    });

    expect(wordOf({ store })).toBe('Artifacts');
    store.getState().up();
    expect(placeOf({ store })).toEqual(sessionPlace({ sessionId: LEDGER, lens: 'plans' }));
  });

  it.each([OVERVIEW, RUNS, sessionPlace({ sessionId: LEDGER, lens: 'context' })])(
    'has nothing to say on a tab',
    (tab) => {
      const store = windowStore();
      visit({ store, places: [BUILDER_PAGE, tab] });

      expect(backOf({ state: store.getState(), sessionId: LEDGER })).toBeNull();
      store.getState().up();
      expect(placeOf({ store })).toEqual(HOME_PLACE);
    },
  );
});

describe('back skips a page that is gone', () => {
  it('skips a closed agent', () => {
    const store = windowStore();
    visit({ store, places: [RUNS, HELPER_PAGE, BUILDER_PAGE] });
    store.setState((state) => ({
      sessionPhaseRuns: {
        [LEDGER]: (state.sessionPhaseRuns[LEDGER] ?? []).filter((agent) => agent.id !== HELPER),
      },
    }));

    expect(wordOf({ store })).toBe('Runs');
    store.getState().up();
    expect(placeOf({ store })).toEqual(RUNS);
  });

  it('skips a removed branch', () => {
    const store = windowStore();
    visit({ store, places: [RUNS, BRANCH_WORK, LEAD_PAGE] });
    store.setState({ sessionProjectMounts: { [LEDGER]: [] } });

    expect(wordOf({ store })).toBe('Runs');
    store.getState().up();
    expect(placeOf({ store })).toEqual(RUNS);
  });

  it('skips a deleted artifact once the artifacts are read', () => {
    const store = windowStore();
    visit({ store, places: [RUNS, PLAN_PAGE, LEAD_PAGE] });

    expect(wordOf({ store })).toBe('Artifact');
    store.setState({ sessionArtifacts: { [LEDGER]: [] }, sessionPlans: { [LEDGER]: [] } });
    expect(wordOf({ store })).toBe('Runs');
  });
});

describe('the word is the page the click lands on', () => {
  const PAGES: ReadonlyArray<Place> = [
    OVERVIEW,
    RUNS,
    LEAD_PAGE,
    BUILDER_PAGE,
    HELPER_PAGE,
    BRANCH_WORK,
    PLAN_PAGE,
    sessionPlace({ sessionId: LEDGER, lens: 'context' }),
    sessionPlace({ sessionId: LEDGER, lens: 'activity' }),
    branchPlace({ sessionId: LEDGER, mountPath: WORKTREE, tab: 'files' }),
    sessionPlace({
      sessionId: LEDGER,
      lens: 'github_issue',
      target: { kind: 'github-issue', issueNumber: 482 },
    }),
  ];

  it('from every page to every page', () => {
    for (const before of [HOME_PLACE, ...PAGES]) {
      for (const page of PAGES) {
        const store = windowStore();
        visit({ store, places: [HOME_PLACE, before, page] });
        const target = backOf({ state: store.getState(), sessionId: LEDGER });
        if (target === null) {
          continue;
        }
        store.getState().up();
        expect(landingWordOf({ store })).toBe(target.word);
        expect(target.word).not.toBeNull();
      }
    }
  });

  it('ten backs in a row reach a tab and never loop', () => {
    const store = windowStore();
    visit({
      store,
      places: [HOME_PLACE, HELPER_PAGE, BUILDER_PAGE, HELPER_PAGE, LEAD_PAGE, BUILDER_PAGE],
    });
    const words: Array<string | null> = [];
    for (let step = 0; step < 10; step += 1) {
      const target = backOf({ state: store.getState(), sessionId: LEDGER });
      if (target === null) {
        break;
      }
      words.push(target.word);
      store.getState().up();
    }

    expect(words).toEqual([
      'Lead',
      'Scout 1.1',
      'Implementer 1',
      'Scout 1.1',
      'Implementer 1',
      'Lead',
      'Overview',
    ]);
    expect(placeOf({ store })).toEqual(OVERVIEW);
  });

  it('keeps the history inside its limit when it adds the parent', () => {
    const store = windowStore();
    Array.from({ length: HISTORY_LIMIT }, (_, index) =>
      store
        .getState()
        .navigate({ to: sessionPlace({ sessionId: index % 2 === 0 ? RELAY : LEDGER }) }),
    );
    store.getState().navigate({ to: HOME_PLACE });
    store.getState().navigate({ to: BUILDER_PAGE });
    store.getState().up();

    expect(placeOf({ store })).toEqual(LEAD_PAGE);
    expect(store.getState().navigation[WS]?.entries).toHaveLength(HISTORY_LIMIT);
    store.getState().forward();
    expect(placeOf({ store })).toEqual(BUILDER_PAGE);
  });

  it('keeps the page you leave when every page of a full history is one branch', () => {
    const store = windowStore();
    const tabs = ['files', 'work'] as const;
    Array.from({ length: HISTORY_LIMIT + 2 }, (_, index) =>
      store.getState().navigate({
        to: branchPlace({
          sessionId: LEDGER,
          mountPath: WORKTREE,
          tab: tabs[index % 2] ?? 'files',
        }),
      }),
    );
    const left = placeOf({ store });
    store.getState().backInSession({ sessionId: LEDGER });

    expect(placeOf({ store })).toEqual(OVERVIEW);
    expect(store.getState().navigation[WS]?.entries).toHaveLength(HISTORY_LIMIT);
    store.getState().forward();
    expect(store.getState().navigation[WS]?.entries.at(-1)?.place).toEqual(left);
  });
});

describe('a split reads the pages of each session apart', () => {
  it('says the page before of each pane, focused or not', () => {
    const store = windowStore();
    splitOf({ store });
    visit({
      store,
      places: [
        RUNS,
        BUILDER_PAGE,
        sessionPlace({ sessionId: RELAY, lens: 'context' }),
        sessionPlace({ sessionId: RELAY, lens: 'activity' }),
      ],
    });

    expect(wordOf({ store, sessionId: LEDGER })).toBe('Runs');
    expect(wordOf({ store, sessionId: RELAY })).toBe('Context');
  });

  it('keeps the page before when the focus moves between the panes', () => {
    const store = windowStore();
    splitOf({ store });
    visit({
      store,
      places: [
        RUNS,
        BUILDER_PAGE,
        sessionPlace({ sessionId: RELAY, lens: 'context' }),
        BUILDER_PAGE,
      ],
    });

    expect(wordOf({ store })).toBe('Runs');
    store.getState().up();
    expect(placeOf({ store })).toEqual(RUNS);
  });

  it('back in an unfocused pane moves that pane and leaves the other one', () => {
    const store = windowStore();
    splitOf({ store });
    visit({
      store,
      places: [RUNS, BUILDER_PAGE, sessionPlace({ sessionId: RELAY, lens: 'activity' })],
    });

    store.getState().backInSession({ sessionId: LEDGER });

    expect(placeOf({ store })).toEqual(RUNS);
    expect(store.getState().activeLens[RELAY]).toBe('activity');
  });

  it('goes to the parent in a pane that has no page before', () => {
    const store = windowStore();
    splitOf({ store });
    visit({ store, places: [sessionPlace({ sessionId: RELAY, lens: 'context' }), BUILDER_PAGE] });

    expect(wordOf({ store })).toBe('Lead');
  });
});
