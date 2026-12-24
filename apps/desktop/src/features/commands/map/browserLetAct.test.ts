vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { BrowserTab } from '../../../store/slices/browser/types';
import type { BrowserLend } from '../../../store/slices/browser-lend/types';
import { READ_ONLY_FACTS } from '../../../__tests__/helpers/lendFixtures';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const project = aProject({ workspaceId: WORKSPACE, name: 'payments-api' });
const session = aSession({ goal: 'Retry failed webhook deliveries', workspaceId: WORKSPACE });

const host = aSession({ goal: 'Map the retry queue', workspaceId: WORKSPACE });

const docs: BrowserTab = {
  id: 'tab-docs',
  sessionId: session.id,
  projectId: null,
  url: 'https://docs.acme.dev/webhooks',
  title: 'Webhook docs',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const lentDocs: BrowserLend = {
  tabId: 'live-docs',
  sessionId: session.id,
  origin: 'https://docs.acme.dev',
  state: 'lent',
  endReason: null,
  lastRead: null,
  readKinds: [],
  ...READ_ONLY_FACTS,
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    currentSessionId: session.id,
    projects: [project],
    browserSessionTabs: { [session.id]: [docs] },
    browserActiveTab: { [session.id]: docs.id },
    browserShownPin: {},
    browserLiveTabs: { [session.id]: { [docs.id]: 'live-docs' } },
    browserClosedTabs: {},
    sessionPhaseRuns: { [session.id]: [anAgent({ kind: 'auto' })] },
    browserLends: { [session.id]: { 'live-docs': lentDocs } },
  });
  vi.clearAllMocks();
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const LET_ACT: PlanInputStep = { commandId: 'browser.letAct', args: { session: session.id } };

describe('browser.letAct', () => {
  it('asks before it lets the Lead act and names the tab and the session', async () => {
    const letBrowserTabAct = vi.fn(async () => ({ kind: 'done' as const }));
    store.setState({ letBrowserTabAct });

    const step = await runStep({ step: LET_ACT });

    expect(step?.status).toBe('needs');
    expect(step?.describe).toBe(
      'Let the Lead of Retry failed webhook deliveries click and type in Webhook docs',
    );
    expect(letBrowserTabAct).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(letBrowserTabAct).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-docs',
      sessionId: session.id,
    });
  });

  it('names the owner of a visited tab when the tab is taken back', async () => {
    const takeBackBrowserTab = vi.fn(async () => ({ kind: 'done' as const }));
    store.setState({
      takeBackBrowserTab,
      sessions: [session, host],
      browserVisitedTab: {
        [host.id]: {
          ownerSessionId: session.id,
          tabId: docs.id,
          ownerTitle: session.goal,
          end: null,
        },
      },
    });

    const step = await runStep({
      step: { commandId: 'browser.takeBack', args: { session: host.id } },
    });

    expect(step?.describe).toBe(
      'Take Webhook docs back from the Lead of Retry failed webhook deliveries',
    );
    expect(takeBackBrowserTab).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-docs',
      sessionId: session.id,
    });
  });

  it('names the session whose Lead gets the right when the pane visits its tab', async () => {
    const letBrowserTabAct = vi.fn(async () => ({ kind: 'done' as const }));
    store.setState({
      letBrowserTabAct,
      sessions: [session, host],
      browserVisitedTab: {
        [host.id]: {
          ownerSessionId: session.id,
          tabId: docs.id,
          ownerTitle: session.goal,
          end: null,
        },
      },
    });

    const step = await runStep({
      step: { commandId: 'browser.letAct', args: { session: host.id } },
    });

    expect(step?.describe).toBe(
      'Let the Lead of Retry failed webhook deliveries click and type in Webhook docs',
    );

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(letBrowserTabAct).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-docs',
      sessionId: session.id,
    });
  });

  it('is a confirm command and the map holds no command for the yes of an ask', () => {
    const risk = commandMap.find((command) => command.id === 'browser.letAct')?.risk;

    expect(risk).toBe('confirm');
    expect(
      commandMap
        .map((command) => command.id)
        .filter((id) => /^browser\.(answer|ask|press|write|yes|allow|deny)/i.test(id)),
    ).toEqual([]);
  });

  it('refuses a tab that is not lent, one that already acts and one that cannot act', async () => {
    store.setState({ browserLends: {} });
    expect((await runStep({ step: LET_ACT }))?.reason).toBe("That tab isn't lent to the Lead.");

    store.setState({
      browserLends: { [session.id]: { 'live-docs': { ...lentDocs, canAct: true } } },
    });
    expect((await runStep({ step: LET_ACT }))?.reason).toBe(
      'The Lead can already click and type in that tab.',
    );

    store.setState({
      browserLends: { [session.id]: { 'live-docs': { ...lentDocs, isActSupported: false } } },
    });
    expect((await runStep({ step: LET_ACT }))?.reason).toBe(
      "This tab can't be used to click and type.",
    );
  });

  it('says why when the host refuses', async () => {
    store.setState({
      letBrowserTabAct: vi.fn(async () => ({
        kind: 'refused' as const,
        error: { kind: 'refused', message: 'act_unsupported' },
      })),
    });
    await runStep({ step: LET_ACT });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      "This tab can't be used to click and type.",
    );
  });
});
