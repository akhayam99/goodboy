// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertAgent } from '@goodboy/db';
import { brandId, type AgentId, type AutoTreeId, type SessionId } from '@goodboy/types';
import { nextProjectId, nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryAgent,
  buildStoryProject,
  buildStorySession,
  importStore,
  openStorySqlite,
  storySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { FIXTURE_ROOT, FIXTURE_TREE, aView } from '../../../auto/testing/autoViewFixtures';
import { mountFixture } from '../../../../__tests__/helpers/actionFixtures';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import type { BrowserTab, TabOwner } from '../../../../store/slices/browser/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import type { BrowserPickedElement, BrowserPickRead, BrowserTabFacts } from '../../types';
import { pickLeadKeyOf } from '../../pickLeadKeyOf';
import { BrowserPane } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const LEAD = FIXTURE_ROOT;
const PAYMENTS_API = buildStoryProject({
  id: nextProjectId(),
  workspaceId: WORKSPACE_ID,
  name: 'payments-api',
  rootPath: '/work/payments-api',
});
const CROP = 'iVBORw==';
const NOTE = 'This should say Pay and confirm';

type OpenArgs = {
  readonly args: { readonly sessionId: SessionId; readonly url: string };
};
type TabArgs = { readonly args: { readonly tabId: string } };
type SaveArgs = {
  readonly args: {
    readonly id: string;
    readonly owner: TabOwner;
    readonly url: string;
    readonly title: string;
  };
};
type OwnerArgs = { readonly args: { readonly owner: TabOwner } };
type PickArgs = {
  readonly args: { readonly tabId: string; readonly op: 'start' | 'stop' | 'read' };
};
type TypeParams = { readonly text: string };
type ClickParams = { readonly elements: ReadonlyArray<BrowserPickedElement> };
type CropMode = 'ok' | 'wait';
type StoryState = ReturnType<StoryStore['getState']>;

const elementOf = (over: Partial<BrowserPickedElement>): BrowserPickedElement => ({
  tag: 'button',
  label: 'button.pay',
  selector: '#root > main > button.pay',
  text: 'Pay $85.00',
  html: '<button class="pay">Pay $85.00</button>',
  isHtmlCut: false,
  styles: [{ name: 'display', value: 'inline-flex' }],
  component: 'PayButton',
  source: { path: '/src/checkout/PayButton.tsx', line: 42 },
  isSourceSettled: true,
  rect: { x: 8, y: 99.5, width: 101, height: 34 },
  url: 'http://localhost:5173/checkout',
  ...over,
});

const PAY = elementOf({});
const SHIPPING = elementOf({
  tag: 'div',
  label: 'div.line',
  selector: 'div.cart > div.line:nth-of-type(3)',
  text: 'Shipping $0.00',
  component: 'CartLine',
  source: null,
});

let store: StoryStore;
let rows: BrowserTab[];
let live: BrowserTabFacts[];
let opened: number;
let page: BrowserPickRead;
let cropMode: CropMode;
let releaseCrop: (() => void) | null;
let startMode: CropMode;
let releaseStart: (() => void) | null;
let isReadFailing: boolean;

const rowOf = ({ args }: SaveArgs): BrowserTab => ({
  id: args.id,
  sessionId: args.owner.kind === 'session' ? args.owner.sessionId : null,
  projectId: args.owner.kind === 'project' ? args.owner.projectId : null,
  url: args.url,
  title: args.title,
  position: rows.length,
  createdAt: 1,
  updatedAt: 1,
});

const factsOf = ({ args }: OpenArgs): BrowserTabFacts => {
  opened += 1;
  const facts: BrowserTabFacts = {
    id: `live-${opened}`,
    sessionId: args.sessionId,
    url: args.url,
    title: 'Checkout',
    state: 'live',
    isShown: false,
    hiddenSinceMs: null,
    openerId: null,
    isPasskeyBlocked: false,
  };
  live = [...live, facts];
  return facts;
};

const answerPick = async ({ args }: PickArgs): Promise<BrowserPickRead> => {
  if (args.op === 'read' && isReadFailing) {
    throw new Error('read timed out');
  }
  if (args.op === 'start' && startMode === 'wait') {
    await new Promise<void>((resolve) => {
      releaseStart = resolve;
    });
  }
  if (args.op === 'start') {
    page = { ...page, isOn: true, isLeft: false, round: page.round + 1, picks: [] };
  }
  if (args.op === 'stop') {
    page = { ...page, isOn: false, round: page.round + 1 };
  }
  return page;
};

const answerCrop = async (): Promise<string> => {
  if (cropMode === 'wait') {
    await new Promise<void>((resolve) => {
      releaseCrop = resolve;
    });
  }
  return CROP;
};

const stubHost = () => {
  stubStoryInvoke({
    browser_tab_rows_list: ({ args }: OwnerArgs) =>
      rows.filter((row) =>
        args.owner.kind === 'session'
          ? row.sessionId === args.owner.sessionId
          : args.owner.kind === 'project' && row.projectId === args.owner.projectId,
      ),
    browser_workspace_tab_rows_list: () => rows,
    browser_tab_row_save: ({ args }: SaveArgs) => {
      const row = rowOf({ args });
      rows = [...rows.filter((existing) => existing.id !== row.id), row];
      return row;
    },
    browser_tab_row_delete: () => null,
    browser_tab_open: ({ args }: OpenArgs) => factsOf({ args }),
    browser_tab_list: () => live,
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    browser_tab_place: null,
    browser_tab_show: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_navigate: null,
    browser_tab_reload: null,
    browser_pick: answerPick,
    browser_element_snapshot: answerCrop,
    monitor_snapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
    process_ledger_list: [],
    monitor_watched_ports: [],
  });
};

type PayloadParams = {
  readonly payload: unknown;
};

const opOf = ({ payload }: PayloadParams): unknown => {
  const args: unknown =
    typeof payload === 'object' && payload !== null ? Reflect.get(payload, 'args') : null;
  return typeof args === 'object' && args !== null ? Reflect.get(args, 'op') : null;
};

const pickCalls = () =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === 'browser_pick')
    .map(([, payload]) => opOf({ payload }));

const typeAddress = async ({ text }: TypeParams) => {
  const field = await screen.findByRole('combobox', { name: 'Address or search' });
  fireEvent.change(field, { target: { value: text } });
  const form = field.closest('form');
  if (form === null) {
    throw new Error('The address field sits in no form.');
  }
  await act(async () => {
    fireEvent.submit(form);
  });
};

const tabIds = () => store.getState().browserSessionTabs[SESSION_ID]?.map((tab) => tab.id);

const leadQueue = () => store.getState().agentQueue[LEAD] ?? [];

const sentToLead = () => store.getState().sentToLead[pickLeadKeyOf({ sessionId: SESSION_ID })];

type LeadParams = { readonly id: AgentId };

const insertLead = async ({ id }: LeadParams) =>
  insertAgent(storySqlite(), {
    id,
    sessionId: SESSION_ID,
    ordinal: 0,
    name: 'Lead',
    status: 'running',
    kind: 'auto',
  });

const noteField = () => screen.findByRole('textbox', { name: 'Note for the Lead' });

const openCheckout = async () => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await typeAddress({ text: 'localhost:5173/checkout' });
  await waitFor(() => expect(tabIds()).toEqual(['live-1']));
};

const startPicking = async () => {
  const button = screen.getByRole('button', { name: 'Select an element' });
  await act(async () => {
    fireEvent.click(button);
  });
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Select an element' }).getAttribute('aria-pressed'),
    ).toBe('true'),
  );
};

const clickInPage = async ({ elements }: ClickParams) => {
  page = { ...page, round: page.round + 1, picks: elements };
  return noteField();
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  rows = [];
  live = [];
  opened = 0;
  cropMode = 'ok';
  releaseCrop = null;
  startMode = 'ok';
  releaseStart = null;
  isReadFailing = false;
  page = {
    doc: 'k3x9',
    isHeard: true,
    isOn: false,
    isLeft: false,
    round: 0,
    scale: 2,
    picks: [],
  };
  await resetStoryStore();
  const db = await openStorySqlite();
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [WORKSPACE_ID, 'Harborline', 'harborline'],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)',
    [SESSION_ID, WORKSPACE_ID, 'Fix the checkout total', 'idle'],
  );
  await insertLead({ id: LEAD });
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    projects: [PAYMENTS_API],
    sessions: [
      buildStorySession({
        id: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        goal: 'Fix the checkout total',
        providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
      }),
    ],
    currentSessionId: SESSION_ID,
    sessionPhaseRuns: {
      [SESSION_ID]: [
        buildStoryAgent({ id: LEAD, sessionId: SESSION_ID, name: 'Lead', kind: 'auto' }),
      ],
    },
    workWorkspaceId: WORKSPACE_ID,
    workLeads: [
      {
        treeId: FIXTURE_TREE,
        sessionId: SESSION_ID,
        sessionGoal: 'Fix the checkout total',
        projectId: null,
        branches: [],
        projectIds: [],
        places: [],
        view: aView({}),
      },
    ],
    loadWorkLeads: vi.fn(async () => undefined),
    drainAgentQueue: vi.fn(async () => undefined),
    sessionProjectMounts: {
      [SESSION_ID]: [mountFixture({ sessionId: SESSION_ID, projectId: PAYMENTS_API.id })],
    },
  });
  store.getState().openDrawer({ kind: 'browser', sessionId: SESSION_ID, payload: null });
  stubHost();
});

afterEach(() => {
  cleanup();
});

describe('pick an element and send it to the Lead', () => {
  it('sends the element, its picture and the note to the Lead and keeps you on the page', async () => {
    await openCheckout();
    await startPicking();

    const note = await clickInPage({ elements: [PAY] });
    const card = screen.getByRole('group', { name: 'Send what you picked to the Lead' });
    expect(card.textContent).toContain('<PayButton>  src/checkout/PayButton.tsx:42');
    expect(card.textContent).toContain('To the Lead of Fix the checkout total');
    expect(screen.getByRole('button', { name: /Model routing/ }).hasAttribute('disabled')).toBe(
      false,
    );
    fireEvent.change(note, { target: { value: NOTE } });
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Enter' });
    });

    await waitFor(() => expect(leadQueue()).toHaveLength(1));
    const [turn] = leadQueue();
    expect(turn?.content).toBe(NOTE);
    expect(turn?.attachments.map((file) => file.mimeType)).toEqual(['text/markdown', 'image/png']);
    expect(turn?.override?.providerId).toBeDefined();
    expect(turn?.override?.selection).toBeDefined();
    expect(sentToLead()?.phase).toBe('sent');
    expect(store.getState().agentDraft[LEAD] ?? '').toBe('');
    expect(store.getState().outputHandoffs[LEAD] ?? []).toEqual([]);
    expect(pickCalls()).toContain('stop');
    expect(store.getState().currentSessionId).toBe(SESSION_ID);
    expect((await screen.findByText(/has it/)).textContent).toContain('Not read yet');
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Note for the Lead' })).toBeNull(),
    );
  });

  it('sends the elements without a note when the picks are enough', async () => {
    await openCheckout();
    await startPicking();

    const note = await clickInPage({ elements: [PAY, SHIPPING] });
    await screen.findByText('2 elements');
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Enter' });
    });

    await waitFor(() => expect(leadQueue()).toHaveLength(1));
    const [turn] = leadQueue();
    expect(turn?.content).toBe('Look at what I picked on the page.');
    expect(turn?.attachments.map((file) => file.fileName)).toEqual([
      'paybutton-checkout.md',
      'paybutton-checkout.png',
      'cartline-checkout.md',
      'cartline-checkout.png',
    ]);
  });

  it('starts on the key, and Esc in the note leaves without sending anything', async () => {
    await openCheckout();
    await act(async () => {
      pressShortcut({ id: 'browser.pick' });
    });
    await waitFor(() => expect(pickCalls()).toEqual(expect.arrayContaining(['start'])));

    const note = await clickInPage({ elements: [PAY] });
    fireEvent.change(note, { target: { value: NOTE } });
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Escape' });
    });

    expect(screen.queryByRole('textbox', { name: 'Note for the Lead' })).toBeNull();
    expect(pickCalls()).toContain('stop');
    expect(leadQueue()).toEqual([]);
    expect(sentToLead()).toBeUndefined();
  });

  it('closes the note when Esc was pressed in the page', async () => {
    await openCheckout();
    await startPicking();
    await clickInPage({ elements: [PAY] });

    page = { ...page, isOn: false, isLeft: true, round: page.round + 1 };

    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Note for the Lead' })).toBeNull(),
    );
    expect(
      screen.getByRole('button', { name: 'Select an element' }).getAttribute('aria-pressed'),
    ).toBe('false');
    expect(leadQueue()).toEqual([]);
  });

  it('lets the To chip change the Lead when the session has two', async () => {
    const second = brandId<AutoTreeId>({ value: 'tree-ledger-core' });
    const other = brandId<AgentId>({ value: 'agent-ledger-core' });
    const first = store.getState().workLeads[0];
    if (first === undefined) {
      throw new Error('The first Lead is not seeded.');
    }
    act(() => {
      store.setState((state) => ({
        sessionPhaseRuns: {
          [SESSION_ID]: [
            ...(state.sessionPhaseRuns[SESSION_ID] ?? []),
            buildStoryAgent({ id: other, sessionId: SESSION_ID, name: 'Lead', kind: 'auto' }),
          ],
        },
        workLeads: [
          ...state.workLeads,
          {
            ...first,
            treeId: second,
            updatedAt: 1,
            view: { ...first.view, tree: { ...first.view.tree, id: second, rootAgentId: other } },
          },
        ],
      }));
    });
    await insertLead({ id: other });
    await openCheckout();
    await startPicking();
    const note = await clickInPage({ elements: [PAY] });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /To the Lead of/ }));
    });
    const rows = await screen.findAllByRole('menuitem');
    expect(rows).toHaveLength(2);
    await act(async () => {
      fireEvent.click(rows[1] ?? rows[0] ?? note);
    });
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Enter' });
    });

    await waitFor(() => expect(store.getState().agentQueue[other] ?? []).toHaveLength(1));
    expect(leadQueue()).toEqual([]);
  });

  it('starts a Lead with the picks when the session has none', async () => {
    const spawnAgent = vi.fn<StoryState['spawnAgent']>(async () => LEAD);
    const addGoalAttachments = vi.fn<StoryState['addGoalAttachments']>(async () => undefined);
    act(() => {
      store.setState({ workLeads: [], spawnAgent, addGoalAttachments, loadAutoTrees: vi.fn() });
    });
    await openCheckout();
    await startPicking();

    const note = await clickInPage({ elements: [PAY] });
    expect(
      screen.getByRole('group', { name: 'Send what you picked to the Lead' }).textContent,
    ).toContain('To a new Lead');
    expect(screen.queryByRole('button', { name: /Model routing/ })).toBeNull();
    fireEvent.change(note, { target: { value: NOTE } });
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Enter' });
    });

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      initialPrompt: NOTE,
    });
    const attached = addGoalAttachments.mock.calls[0]?.[1] ?? [];
    expect(attached.map((file) => file.mimeType)).toEqual(['text/markdown', 'image/png']);
    expect(store.getState().currentSessionId).toBe(SESSION_ID);
  });

  it('keeps the picks on the line when the send was not saved and sends them again on Retry', async () => {
    const saved = store.getState().enqueueAgentMessage;
    act(() => {
      store.setState({ enqueueAgentMessage: vi.fn(async () => false) });
    });
    await openCheckout();
    await startPicking();
    const note = await clickInPage({ elements: [PAY] });
    fireEvent.change(note, { target: { value: NOTE } });
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Enter' });
    });

    expect((await screen.findByRole('alert')).textContent).toBe(
      "The message couldn't be saved, so it was not sent.",
    );
    expect(sentToLead()?.phase).toBe('failed');
    act(() => {
      store.setState({ enqueueAgentMessage: saved });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });

    await waitFor(() => expect(leadQueue()).toHaveLength(1));
    expect(leadQueue()[0]?.attachments).toHaveLength(2);
    expect(leadQueue()[0]?.content).toBe(NOTE);
    expect(sentToLead()?.phase).toBe('sent');
  });

  it('stops the page picker when the tab changed before the start was answered', async () => {
    startMode = 'wait';
    await openCheckout();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Select an element' }));
    });
    await waitFor(() => expect(releaseStart).not.toBeNull());

    await act(async () => {
      pressShortcut({ id: 'browser.newTab' });
    });
    await typeAddress({ text: 'harborline.dev/billing' });
    await waitFor(() => expect(tabIds()).toEqual(['live-1', 'live-2']));
    await act(async () => {
      releaseStart?.();
    });

    await waitFor(() => expect(pickCalls()).toEqual(['start', 'stop']));
    expect(
      screen.getByRole('button', { name: 'Select an element' }).getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('stops the page picker when the pane closed before the start was answered', async () => {
    startMode = 'wait';
    await openCheckout();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Select an element' }));
    });
    await waitFor(() => expect(releaseStart).not.toBeNull());

    cleanup();
    await act(async () => {
      releaseStart?.();
    });

    await waitFor(() => expect(pickCalls()).toEqual(['start', 'stop']));
  });

  it('stops the page picker and says so when reading it fails', async () => {
    await openCheckout();
    await startPicking();

    isReadFailing = true;

    await waitFor(() => expect(pickCalls()).toContain('stop'));
    expect(await screen.findByRole('alert')).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Select an element' }).getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('drops a late picture once the shown tab changed and still sends the element', async () => {
    cropMode = 'wait';
    await openCheckout();
    await startPicking();
    const note = await clickInPage({ elements: [PAY] });
    await act(async () => {
      fireEvent.keyDown(note, { key: 'Enter' });
    });
    await waitFor(() => expect(releaseCrop).not.toBeNull());

    await act(async () => {
      pressShortcut({ id: 'browser.newTab' });
    });
    await typeAddress({ text: 'harborline.dev/billing' });
    await waitFor(() => expect(tabIds()).toEqual(['live-1', 'live-2']));
    await act(async () => {
      releaseCrop?.();
    });

    await waitFor(() => expect(leadQueue()).toHaveLength(1));
    expect(leadQueue()[0]?.attachments.map((file) => file.mimeType)).toEqual(['text/markdown']);
  });
});
