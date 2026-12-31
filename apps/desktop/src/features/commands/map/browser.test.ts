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
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';
import type { BrowserPageLink } from '../../browser/types';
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
  navigate: vi.fn(async (_params: { readonly tabId: string; readonly url: string }) => null),
  pageLinks: vi.fn<() => Promise<ReadonlyArray<BrowserPageLink>>>(async () => []),
  clearData: vi.fn(async (_params: { readonly tabId: string; readonly host: string }) => null),
  openPage: vi.fn<() => Promise<OpenOutcome>>(async () => 'opened'),
  sendPageToAgent: vi.fn(),
}));

vi.mock('../../browser/browserHost', () => ({
  browserHost: {
    close: host.close,
    reload: host.reload,
    back: host.back,
    forward: host.forward,
    navigate: host.navigate,
    pageLinks: host.pageLinks,
    clearData: host.clearData,
  },
}));
vi.mock('../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));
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

const WORKSPACE_SCOPE = workspaceBrowserScope({ workspaceId: WORKSPACE });

const showWorkspaceBrowser = (): void =>
  store.setState({
    currentSessionId: null,
    browserSessionTabs: { [WORKSPACE_SCOPE]: [board, docs] },
    browserActiveTab: { [WORKSPACE_SCOPE]: docs.id },
    browserLiveTabs: { [WORKSPACE_SCOPE]: { [docs.id]: 'live-docs', [board.id]: 'live-board' } },
  });

const pageLinks: ReadonlyArray<BrowserPageLink> = ['Retry guide', 'Signature guide'].map(
  (title, index) => ({
    title,
    url: `https://docs.acme.dev/${index + 1}`,
    isHeading: true,
    isInView: true,
  }),
);

describe('the browser of the workspace, with no session open', () => {
  it('goes back and asks for no session', async () => {
    showWorkspaceBrowser();

    const step = await runStep({ step: { commandId: 'browser.back', args: {} } });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Go back in the browser');
    expect(host.back).toHaveBeenCalledExactlyOnceWith({ tabId: 'live-docs' });
  });

  it('opens the second link of the page in the same tab, with no question', async () => {
    showWorkspaceBrowser();
    host.pageLinks.mockResolvedValue(pageLinks);

    const step = await runStep({
      step: { commandId: 'browser.openLink', args: { position: 2 } },
    });

    expect(step?.status).toBe('done');
    expect(host.navigate).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-docs',
      url: 'https://docs.acme.dev/2',
    });
  });
});

describe('browser.openLink', () => {
  it('opens a link by its words', async () => {
    host.pageLinks.mockResolvedValue(pageLinks);

    const step = await runStep({
      step: { commandId: 'browser.openLink', args: { words: 'retry guide' } },
    });

    expect(step?.status).toBe('done');
    expect(host.navigate.mock.calls[0]?.[0].url).toBe('https://docs.acme.dev/1');
  });

  it('says so when the page has no such link, and a retry reads the page again', async () => {
    host.pageLinks.mockResolvedValueOnce([]).mockResolvedValue(pageLinks);

    const missed = await runStep({
      step: { commandId: 'browser.openLink', args: { position: 1 } },
    });

    expect(missed?.reason).toBe("That link isn't on the page.");
    expect(host.navigate).not.toHaveBeenCalled();

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('asks which link when none is named', async () => {
    const step = await runStep({ step: { commandId: 'browser.openLink', args: {} } });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Say which link: the second one, or the words of its title.');
  });
});

describe('browser.clearSite', () => {
  it('asks first, then clears the site of the tab that shows it', async () => {
    showWorkspaceBrowser();

    const asked = await runStep({
      step: { commandId: 'browser.clearSite', args: { site: 'status.acme.dev' } },
    });

    expect(asked?.status).toBe('needs');
    expect(asked?.describe).toBe('Clear the browser data of status.acme.dev and sign out there');
    expect(host.clearData).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(host.clearData).toHaveBeenCalledExactlyOnceWith({
      tabId: 'live-board',
      scope: 'site',
      host: 'status.acme.dev',
      extraHosts: [],
    });
  });

  it('asks with the exact host of the page, www and m included', async () => {
    const mobile = { ...docs, url: 'https://m.acme.dev/limits' };
    const wide = { ...board, url: 'https://www.acme.dev' };
    store.setState({ browserSessionTabs: { [session.id]: [mobile, wide] } });

    const onMobile = await runStep({
      step: { commandId: 'browser.clearSite', args: { site: 'acme.dev' } },
    });
    store.setState({ browserActiveTab: { [session.id]: board.id } });
    const onWide = await runStep({ step: { commandId: 'browser.clearSite', args: {} } });

    expect(onMobile?.describe).toBe('Clear the browser data of m.acme.dev and sign out there');
    expect(onWide?.describe).toBe('Clear the browser data of www.acme.dev and sign out there');
  });

  it('clears nothing when another tab came in front between the question and the yes', async () => {
    const twin = { ...board, url: docs.url };
    store.setState({ browserSessionTabs: { [session.id]: [docs, twin] } });
    await runStep({ step: { commandId: 'browser.clearSite', args: {} } });

    store.setState({ browserActiveTab: { [session.id]: twin.id } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      'That changed since you saw it. Say it again.',
    );
    expect(host.clearData).not.toHaveBeenCalled();
  });

  it('clears nothing when the page moved to another host of the site before the yes', async () => {
    const wide = { ...docs, url: 'https://www.acme.dev' };
    const mobile = { ...docs, url: 'https://m.acme.dev' };
    store.setState({ browserSessionTabs: { [session.id]: [wide] } });
    await runStep({ step: { commandId: 'browser.clearSite', args: { site: 'acme.dev' } } });

    store.setState({ browserSessionTabs: { [session.id]: [mobile] } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(host.clearData).not.toHaveBeenCalled();
  });

  it('never clears another site when the named one is not open', async () => {
    const step = await runStep({
      step: { commandId: 'browser.clearSite', args: { site: 'harborline.dev' } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Open harborline.dev in the browser first.');
    expect(host.clearData).not.toHaveBeenCalled();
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

describe('browser.takeBack', () => {
  beforeEach(() => {
    store.setState({ sessionPhaseRuns: { [session.id]: [anAgent({ kind: 'auto' })] } });
  });

  const lentDocs = {
    tabId: 'live-docs',
    sessionId: session.id,
    origin: 'https://docs.acme.dev',
    ...READ_ONLY_FACTS,
  };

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
      isByHand: true,
    });
  });

  it('reports a take back as done when the host event confirming it lands before the answer', async () => {
    stubStoryInvoke({
      browser_tab_take_back: () => {
        store.getState().applyBrowserLendEvent({
          event: { ...lentDocs, state: 'ended', endReason: 'taken', lastRead: null },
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
          event: { ...lentDocs, state: 'ended', endReason: 'closed', lastRead: null },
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
});
