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
import { brandId, type MountId, type SessionProjectMount, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { BrowserTab } from '../../../store/slices/browser/types';
import { outputHandoffOf } from '../../../shared/utils/outputHandoff';
import { READ_ONLY_FACTS } from '../../../__tests__/helpers/lendFixtures';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

type OpenOutcome = 'opened' | 'failed' | 'stale';

const host = vi.hoisted(() => ({
  close: vi.fn(async (_params: { readonly tabId: string }) => undefined),
  reload: vi.fn(async (_params: { readonly tabId: string }) => null),
  back: vi.fn(async (_params: { readonly tabId: string }) => null),
  forward: vi.fn(async (_params: { readonly tabId: string }) => null),
  openPage: vi.fn<() => Promise<OpenOutcome>>(async () => 'opened'),
  sendPageToAgent: vi.fn(),
}));

vi.mock('../../browser/browserHost', () => ({
  browserHost: { close: host.close, reload: host.reload, back: host.back, forward: host.forward },
}));
vi.mock('../../browser/openPage', () => ({ openPage: host.openPage }));
vi.mock('../../browser/sendPageToAgent', () => ({ sendPageToAgent: host.sendPageToAgent }));

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const project = aProject({ workspaceId: WORKSPACE, name: 'payments-api' });
const session = aSession({ goal: 'Retry failed webhook deliveries', workspaceId: WORKSPACE });
const agent = anAgent();

const mount = {
  mountId: brandId<MountId>({ value: 'mount-payments' }),
  sessionId: session.id,
  projectId: project.id,
  mountName: 'payments-api',
  worktreePath: '/work/payments-api',
  lastWorktreePath: null,
  repoRoot: '/work/payments-api',
  branch: 'fix/retries',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
} satisfies SessionProjectMount;

type TabParams = {
  readonly id: string;
  readonly title: string;
  readonly url: string;
};

const tabOf = ({ id, title, url }: TabParams): BrowserTab => ({
  id,
  sessionId: session.id,
  projectId: null,
  url,
  title,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const docs = tabOf({
  id: 'tab-docs',
  title: 'Webhook docs',
  url: 'https://docs.acme.dev/webhooks',
});
const board = tabOf({ id: 'tab-board', title: 'Status board', url: 'https://status.acme.dev' });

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
    sessionProjectMounts: { [session.id]: [mount] },
    sessionActiveMount: {},
    browserSessionTabs: { [session.id]: [docs, board] },
    browserActiveTab: { [session.id]: docs.id },
    browserShownPin: {},
    browserLiveTabs: { [session.id]: { [docs.id]: 'live-docs', [board.id]: 'live-board' } },
    browserClosedTabs: {},
    sessionPhaseRuns: { [session.id]: [agent] },
  });
  vi.clearAllMocks();
  host.openPage.mockResolvedValue('opened');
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

describe('browser.nextTab and browser.prevTab', () => {
  it('shows the next tab of the named session and the previous one back', async () => {
    const next = await runStep({
      step: { commandId: 'browser.nextTab', args: { session: session.id } },
    });

    expect(next?.status).toBe('done');
    expect(store.getState().browserActiveTab[session.id]).toBe(board.id);

    await runStep({ step: { commandId: 'browser.prevTab', args: { session: session.id } } });

    expect(store.getState().browserActiveTab[session.id]).toBe(docs.id);
  });

  it('refuses when there is no other tab', async () => {
    store.setState({ browserSessionTabs: { [session.id]: [docs] } });

    const step = await runStep({
      step: { commandId: 'browser.nextTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('There is no other browser tab.');
  });
});

describe('browser.closeTab', () => {
  it('closes exactly the tab it saw, on the host first and then in the store', async () => {
    const closeBrowserTab = vi.fn(async () => true);
    store.setState({ closeBrowserTab });

    const step = await runStep({
      step: { commandId: 'browser.closeTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Close Webhook docs in Retry failed webhook deliveries');
    expect(host.close).toHaveBeenCalledExactlyOnceWith({ tabId: 'live-docs' });
    expect(closeBrowserTab).toHaveBeenCalledExactlyOnceWith({
      sessionId: session.id,
      tabId: docs.id,
    });
  });

  it('fails when the store could not close it and works on the retry', async () => {
    const closeBrowserTab = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    store.setState({ closeBrowserTab });

    const failed = await runStep({
      step: { commandId: 'browser.closeTab', args: { session: session.id } },
    });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(failed?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(closeBrowserTab).toHaveBeenCalledTimes(2);
  });

  it('keeps a pinned tab open', async () => {
    const closeBrowserTab = vi.fn(async () => true);
    const pin = { ...board, projectId: project.id, sessionId: null };
    store.setState({
      closeBrowserTab,
      browserProjectPins: { [project.id]: [pin] },
      browserShownPin: { [session.id]: pin.id },
    });

    const step = await runStep({
      step: { commandId: 'browser.closeTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(closeBrowserTab).not.toHaveBeenCalled();
    expect(host.close).not.toHaveBeenCalled();
  });
});

describe('browser.reload, browser.back and browser.forward', () => {
  it.each([
    ['browser.reload', host.reload],
    ['browser.back', host.back],
    ['browser.forward', host.forward],
  ])('%s acts on the live tab of the named session only', async (commandId, call) => {
    const step = await runStep({ step: { commandId, args: { session: session.id } } });

    expect(step?.status).toBe('done');
    expect(call).toHaveBeenCalledExactlyOnceWith({ tabId: 'live-docs' });
  });

  it('fails in plain words when the host refuses, and works on the retry', async () => {
    host.reload.mockRejectedValueOnce(new Error('page gone'));

    const failed = await runStep({
      step: { commandId: 'browser.reload', args: { session: session.id } },
    });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(failed?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(host.reload).toHaveBeenCalledTimes(2);
  });

  it('refuses when no page is loaded for the tab', async () => {
    store.setState({ browserLiveTabs: { [session.id]: {} } });

    const step = await runStep({
      step: { commandId: 'browser.back', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(host.back).not.toHaveBeenCalled();
  });

  it('refuses when the session has no browser tab', async () => {
    store.setState({ browserSessionTabs: {}, browserActiveTab: {} });

    const step = await runStep({
      step: { commandId: 'browser.forward', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('No browser tab is open.');
    expect(host.forward).not.toHaveBeenCalled();
  });
});

describe('browser.reopenTab', () => {
  it('reopens the closed tab of the named session and forgets it only after it opened', async () => {
    const forgetClosedBrowserTab = vi.fn(async () => undefined);
    store.setState({
      forgetClosedBrowserTab,
      browserClosedTabs: {
        [session.id]: [{ url: 'https://docs.acme.dev/limits', title: 'Limits' }],
      },
    });

    const step = await runStep({
      step: { commandId: 'browser.reopenTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(host.openPage).toHaveBeenCalledExactlyOnceWith({
      sessionId: session.id,
      target: { kind: 'web', url: 'https://docs.acme.dev/limits' },
      bounds: { x: 0, y: 0, width: 1, height: 1 },
    });
    expect(forgetClosedBrowserTab).toHaveBeenCalledExactlyOnceWith({ sessionId: session.id });
  });

  it('keeps the closed tab when the page did not open, and reopens it on the retry', async () => {
    const forgetClosedBrowserTab = vi.fn(async () => undefined);
    store.setState({
      forgetClosedBrowserTab,
      browserClosedTabs: { [session.id]: [{ url: 'https://docs.acme.dev/limits', title: '' }] },
    });
    host.openPage.mockResolvedValueOnce('failed');

    const failed = await runStep({
      step: { commandId: 'browser.reopenTab', args: { session: session.id } },
    });

    expect(failed?.status).toBe('failed');
    expect(forgetClosedBrowserTab).not.toHaveBeenCalled();

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(forgetClosedBrowserTab).toHaveBeenCalledTimes(1);
  });

  it('says nothing was closed instead of opening a page', async () => {
    const step = await runStep({
      step: { commandId: 'browser.reopenTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(host.openPage).not.toHaveBeenCalled();
  });
});

describe('browser.allTabs and browser.showTab', () => {
  it('asks the pane of the named session to list every tab, without words', async () => {
    const step = await runStep({
      step: { commandId: 'browser.allTabs', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('List the browser tabs of Retry failed webhook deliveries');
    expect(store.getState().browserTabListAsks[session.id]).toEqual({ words: '' });
  });

  it('asks the pane to list the tabs that match the spoken name', async () => {
    const step = await runStep({
      step: { commandId: 'browser.showTab', args: { words: ' status ', session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().browserTabListAsks[session.id]).toEqual({ words: 'status' });
  });

  it('refuses to show a tab when no name was said', async () => {
    const step = await runStep({
      step: { commandId: 'browser.showTab', args: { words: '  ', session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Say which tab to show.');
    expect(store.getState().browserTabListAsks[session.id]).toBeUndefined();
  });
});

describe('browser.pin', () => {
  it('pins the tab it saw into the project of the session', async () => {
    const pinBrowserTab = vi.fn(async () => true);
    store.setState({ pinBrowserTab });

    const step = await runStep({
      step: { commandId: 'browser.pin', args: { session: session.id, mode: 'pin' } },
    });

    expect(step?.status).toBe('done');
    expect(pinBrowserTab).toHaveBeenCalledExactlyOnceWith({
      sessionId: session.id,
      projectId: project.id,
      tabId: docs.id,
    });
  });

  it('refuses to unpin a tab that is not pinned and fails when the write fails', async () => {
    const pinBrowserTab = vi.fn(async () => false);
    store.setState({ pinBrowserTab });

    const wrong = await runStep({
      step: { commandId: 'browser.pin', args: { session: session.id, mode: 'unpin' } },
    });
    const failed = await runStep({
      step: { commandId: 'browser.pin', args: { session: session.id, mode: 'pin' } },
    });

    expect(wrong?.reason).toBe("That tab isn't pinned.");
    expect(failed?.status).toBe('failed');
  });
});

describe('browserTab.sendToAgent', () => {
  const queueingHandoff = async ({
    queue,
    agentId,
  }: {
    readonly queue: (params: unknown) => boolean;
    readonly agentId: string;
  }) =>
    queue({
      agentId,
      handoff: outputHandoffOf({
        subject: 'Webhook docs',
        outcome: null,
        projectName: null,
        branch: null,
        output: 'retry after 30 seconds',
      }),
    })
      ? 'sent'
      : 'failed';

  it('shows the page and the session, hands off nothing before the yes, then queues exactly that page for the agent', async () => {
    const queueOutputHandoff = vi.fn();
    store.setState({ queueOutputHandoff });
    host.sendPageToAgent.mockImplementation(queueingHandoff);

    const step = await runStep({
      step: { commandId: 'browserTab.sendToAgent', args: { session: session.id } },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Add Webhook docs to the message of Retry failed webhook deliveries',
      verb: 'Add',
    });
    expect(host.sendPageToAgent).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(host.sendPageToAgent).toHaveBeenCalledTimes(1);
    expect(host.sendPageToAgent.mock.calls[0]?.[0]).toMatchObject({
      sessionId: session.id,
      tabId: 'live-docs',
      rowId: docs.id,
      url: docs.url,
      agentId: agent.id,
    });
    expect(queueOutputHandoff).toHaveBeenCalledTimes(1);
    expect(queueOutputHandoff.mock.calls[0]?.[0]).toMatchObject({ agentId: agent.id });
  });

  it('a cancel hands off nothing', async () => {
    await runStep({
      step: { commandId: 'browserTab.sendToAgent', args: { session: session.id } },
    });

    await store.getState().cancelPlan({ planId: planId() });

    expect(host.sendPageToAgent).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
  });

  it('reports a failed hand off and asks again on the retry', async () => {
    host.sendPageToAgent.mockResolvedValueOnce('failed').mockResolvedValue('sent');
    await runStep({
      step: { commandId: 'browserTab.sendToAgent', args: { session: session.id } },
    });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(host.sendPageToAgent).toHaveBeenCalledTimes(2);
  });

  it('refuses a page that is not on the web and a session with no agent', async () => {
    store.setState({
      browserSessionTabs: {
        [session.id]: [tabOf({ id: 'tab-file', title: 'Report', url: 'file:///work/report.html' })],
      },
      browserActiveTab: { [session.id]: 'tab-file' },
    });
    const local = await runStep({
      step: { commandId: 'browserTab.sendToAgent', args: { session: session.id } },
    });

    store.setState({
      browserSessionTabs: { [session.id]: [docs] },
      browserActiveTab: { [session.id]: docs.id },
      sessionPhaseRuns: {},
    });
    const none = await runStep({
      step: { commandId: 'browserTab.sendToAgent', args: { session: session.id } },
    });

    expect(local?.reason).toBe('Only a web page can be added to a message.');
    expect(none?.reason).toBe('This session has no agent to add the page to.');
    expect(host.sendPageToAgent).not.toHaveBeenCalled();
  });
});

describe('browser commands during a visit', () => {
  const owner = aSession({ goal: 'Fix notify-relay', workspaceId: WORKSPACE });
  const payouts: BrowserTab = {
    ...tabOf({ id: 'tab-payouts', title: 'Payouts', url: 'https://docs.acme.dev/payouts' }),
    sessionId: owner.id,
  };

  beforeEach(() => {
    store.setState({
      sessions: [session, owner],
      browserSessionTabs: { [session.id]: [docs, board], [owner.id]: [payouts] },
      browserLiveTabs: {
        [session.id]: { [docs.id]: 'live-docs', [board.id]: 'live-board' },
        [owner.id]: { [payouts.id]: 'live-payouts' },
      },
      browserVisitedTab: {
        [session.id]: {
          ownerSessionId: owner.id,
          tabId: payouts.id,
          ownerTitle: owner.goal,
          end: null,
        },
      },
    });
  });

  it('closes the visited tab for its owner, on the host and in the store', async () => {
    const closeBrowserTab = vi.fn(async () => true);
    store.setState({ closeBrowserTab });

    const step = await runStep({
      step: { commandId: 'browser.closeTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Close Payouts in Fix notify-relay');
    expect(host.close).toHaveBeenCalledExactlyOnceWith({ tabId: 'live-payouts' });
    expect(closeBrowserTab).toHaveBeenCalledExactlyOnceWith({
      sessionId: owner.id,
      tabId: payouts.id,
    });
  });

  it('steps to the next tab of the named session without visiting it from another pane', async () => {
    store.setState({ browserVisitedTab: {} });
    store.getState().openDrawer({ kind: 'browser', sessionId: owner.id, payload: null });

    const step = await runStep({
      step: { commandId: 'browser.nextTab', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().browserVisitedTab[owner.id]).toBeUndefined();
    expect(store.getState().browserActiveTab[session.id]).toBe(board.id);
  });

  it('refuses to pin the visited tab', async () => {
    const pinBrowserTab = vi.fn(async () => true);
    store.setState({ pinBrowserTab });

    const step = await runStep({
      step: { commandId: 'browser.pin', args: { session: session.id, mode: 'pin' } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Open the session of this tab to pin it.');
    expect(pinBrowserTab).not.toHaveBeenCalled();
  });

  it('refuses to send the visited page to an agent', async () => {
    const step = await runStep({
      step: { commandId: 'browserTab.sendToAgent', args: { session: session.id } },
    });

    expect(step?.reason).toBe('Open the session of this tab to add its page.');
    expect(host.sendPageToAgent).not.toHaveBeenCalled();
  });
});

describe('browser.lend and browser.takeBack', () => {
  beforeEach(() => {
    store.setState({ sessionPhaseRuns: { [session.id]: [anAgent({ kind: 'auto' })] } });
  });

  const lentDocs = {
    tabId: 'live-docs',
    sessionId: session.id,
    origin: 'https://docs.acme.dev',
    state: 'lent' as const,
    endReason: null,
    lastRead: null,
    readKinds: [],
    ...READ_ONLY_FACTS,
  };

  it('lends exactly the live tab it saw and says what it did before it does', async () => {
    const lendBrowserTab = vi.fn(async () => ({ kind: 'done' as const }));
    store.setState({ lendBrowserTab });

    const step = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });

    expect(step?.describe).toBe('Lend Webhook docs to the Lead of Retry failed webhook deliveries');
    expect(step?.status).toBe('needs');
    expect(lendBrowserTab).not.toHaveBeenCalled();
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(lendBrowserTab).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-docs',
      sessionId: session.id,
    });
  });

  it('refuses a local file, a tab that is not open and a tab already lent', async () => {
    const lendBrowserTab = vi.fn(async () => ({ kind: 'done' as const }));
    const file = tabOf({ id: 'tab-file', title: 'Report', url: 'file:///work/report.html' });
    store.setState({
      lendBrowserTab,
      browserSessionTabs: { [session.id]: [file] },
      browserActiveTab: { [session.id]: file.id },
      browserLiveTabs: { [session.id]: { [file.id]: 'live-file' } },
    });
    const local = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });

    store.setState({
      browserSessionTabs: { [session.id]: [docs] },
      browserActiveTab: { [session.id]: docs.id },
      browserLiveTabs: { [session.id]: {} },
    });
    const asleep = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });

    store.setState({
      browserLiveTabs: { [session.id]: { [docs.id]: 'live-docs' } },
      browserLends: { [session.id]: { 'live-docs': lentDocs } },
    });
    const twice = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });

    expect(local?.reason).toBe('Only a web page can be lent.');
    expect(asleep?.reason).toBe("That tab isn't open.");
    expect(twice?.reason).toBe('That tab is already lent to the Lead.');
    expect(lendBrowserTab).not.toHaveBeenCalled();
  });

  it('fails with the reason of a refusal and keeps the store as it was', async () => {
    const lendBrowserTab = vi.fn(async () => ({
      kind: 'refused' as const,
      error: { kind: 'refused', message: 'lend_unavailable' },
    }));
    store.setState({ lendBrowserTab });

    const step = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });

    expect(step?.status).toBe('needs');
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      "Lending a tab isn't available here.",
    );
    expect(store.getState().browserLends).toEqual({});
  });

  it('refuses to lend while the session has no Lead', async () => {
    const lendBrowserTab = vi.fn(async () => ({ kind: 'done' as const }));
    store.setState({ lendBrowserTab, sessionPhaseRuns: { [session.id]: [anAgent()] } });

    const step = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Start a Lead in this session to lend a tab.');
    expect(lendBrowserTab).not.toHaveBeenCalled();
  });

  it('takes a lent tab back and refuses a tab that is not lent', async () => {
    const takeBackBrowserTab = vi.fn(async () => ({ kind: 'done' as const }));
    store.setState({ takeBackBrowserTab });
    const plain = await runStep({
      step: { commandId: 'browser.takeBack', args: { session: session.id } },
    });

    store.setState({ browserLends: { [session.id]: { 'live-docs': lentDocs } } });
    const lent = await runStep({
      step: { commandId: 'browser.takeBack', args: { session: session.id } },
    });

    expect(plain?.status).toBe('failed');
    expect(lent?.status).toBe('done');
    expect(takeBackBrowserTab).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-docs',
      sessionId: session.id,
    });
  });

  it('lends a shown project pin from the pins and not from the session tabs', async () => {
    const lendBrowserTab = vi.fn(async () => ({ kind: 'done' as const }));
    const pin = { ...board, id: 'pin-board', projectId: project.id, sessionId: null };
    store.setState({
      lendBrowserTab,
      browserProjectPins: { [project.id]: [pin] },
      browserShownPin: { [session.id]: pin.id },
      browserLiveTabs: { [session.id]: { [docs.id]: 'live-docs', [pin.id]: 'live-pin' } },
    });

    const step = await runStep({
      step: { commandId: 'browser.lend', args: { session: session.id } },
    });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(step?.status).toBe('needs');
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(lendBrowserTab).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-pin',
      sessionId: session.id,
    });
  });

  it('reports a take back as done when the host event confirming it lands before the answer', async () => {
    stubStoryInvoke({
      browser_tab_take_back: () => {
        store.getState().applyBrowserLendEvent({
          event: { ...lentDocs, state: 'ended', endReason: 'taken' },
        });
        return null;
      },
    });
    store.setState({ browserLends: { [session.id]: { 'live-docs': lentDocs } } });

    const step = await runStep({
      step: { commandId: 'browser.takeBack', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().browserLends).toEqual({});
  });

  it('still fails a take back when an unrelated end overtakes it', async () => {
    stubStoryInvoke({
      browser_tab_take_back: () => {
        store.getState().applyBrowserLendEvent({
          event: { ...lentDocs, state: 'ended', endReason: 'closed' },
        });
        return null;
      },
    });
    store.setState({ browserLends: { [session.id]: { 'live-docs': lentDocs } } });

    const step = await runStep({
      step: { commandId: 'browser.takeBack', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
  });

  it('asks before it lends and not before it takes back', () => {
    const risk = (id: string) => commandMap.find((command) => command.id === id)?.risk;

    expect(risk('browser.lend')).toBe('confirm');
    expect(risk('browser.takeBack')).toBe('act');
  });
});
