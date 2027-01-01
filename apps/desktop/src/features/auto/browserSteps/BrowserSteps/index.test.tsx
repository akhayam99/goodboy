// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type BrowserStep,
  type IsoDateTime,
  type ProviderRunId,
  type TurnState,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, BrowserLendAsk } from '../../../../store/slices/browser-lend/types';
import { BrowserLendLine } from '../../../browser/components/BrowserPane/BrowserLendLine';
import { AutoDelegationLines } from '../../chat/AutoDelegationLines';
import { useAutoChildChat } from '../../hooks/useAutoChildChat';
import { aView, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import {
  aBrowserDelegation,
  browserStepsOf,
  STEP_LEND,
  STEP_SITE,
  STEP_TAB,
} from '../../testing/browserStepFixtures';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const ASK: BrowserLendAsk = {
  id: 'ask-1',
  kind: 'click',
  label: 'Send refund',
  text: null,
  askedAt: 1,
  also: null,
  to: null,
  moreFields: 0,
  isReplacing: false,
  because: null,
  fields: [{ label: 'Customer', value: 'Northwind' }],
};

const NOW = {
  stepId: 'now',
  what: 'type',
  label: 'Description',
  option: null,
  characters: null,
  lines: null,
  files: [],
  startedAt: 900_000,
} as const;

const TAB: BrowserTab = {
  id: 'orders',
  sessionId: FIXTURE_SESSION,
  projectId: null,
  url: `${STEP_SITE}/orders`,
  title: 'Orders',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const RUNNING_TURN: TurnState = {
  kind: 'running',
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  startedAt: brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' }),
};

const CLICK = { what: 'click', label: 'Edit' } as const;
const FAILED = { ...CLICK, outcome: 'failed', reason: 'gone' } as const;

type ShowParams = {
  readonly state: AutoDelegation['state'];
  readonly steps?: ReadonlyArray<BrowserStep>;
  readonly lend?: Partial<BrowserLend>;
};

let store: StoryStore;

const seed = ({ state, steps = [], lend }: ShowParams) => {
  const delegation = aBrowserDelegation({ state });
  const view = aView({ phase: 'waiting', delegations: [delegation] });
  store.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    browserSteps: { [delegation.childAgentId]: steps },
    browserLends:
      lend === undefined ? {} : { [FIXTURE_SESSION]: { [STEP_TAB]: { ...STEP_LEND, ...lend } } },
  });
  return { view, delegation };
};

const show = (params: ShowParams) => {
  const { view } = seed(params);
  return render(
    <AutoDelegationLines
      sessionId={FIXTURE_SESSION}
      view={view}
      delegations={view.delegations}
      agents={[]}
      onOpenChild={vi.fn()}
      onOpenArtifact={vi.fn()}
    />,
  );
};

const PaneLine = () => {
  const lend = store((state) => state.browserLends[FIXTURE_SESSION]?.[STEP_TAB] ?? null);
  return (
    <section aria-label="pane">
      <BrowserLendLine
        tab={TAB}
        lends={{
          shown: lend,
          shownWorker: null,
          turnTextOf: () => null,
          takeBack: () => undefined,
          answer: ({ askId, isAllowed }) =>
            void store.getState().answerBrowserAsk({
              tabId: STEP_TAB,
              sessionId: FIXTURE_SESSION,
              askId,
              isAllowed,
            }),
        }}
      />
    </section>
  );
};

const textsOf = async (): Promise<ReadonlyArray<string>> => {
  const list = await screen.findByRole('list', { name: 'Steps in the browser' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '');
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    browserSessionTabs: { [FIXTURE_SESSION]: [TAB] },
    browserActiveTab: { [FIXTURE_SESSION]: TAB.id },
    browserLiveTabs: { [FIXTURE_SESSION]: { [TAB.id]: STEP_TAB } },
  });
  store.getState().openDrawer({ kind: 'browser', sessionId: FIXTURE_SESSION, payload: null });
});

afterEach(cleanup);

describe('the steps under the row of an agent', () => {
  it('shows them in order, with the present one marked', async () => {
    show({
      state: 'running',
      steps: browserStepsOf([{ what: 'open' }, { what: 'read' }, { what: 'read' }, CLICK]),
      lend: { now: NOW },
    });

    expect(await textsOf()).toEqual([
      'Started on acme.test',
      'Read the page',
      'Pressed Edit',
      'Typing in Description',
    ]);
    const present = screen
      .getAllByRole('listitem')
      .filter((item) => item.getAttribute('aria-current') === 'step');
    expect(present.map((item) => item.textContent)).toEqual(['Typing in Description']);
  });

  it('says the last act only in the list', async () => {
    show({
      state: 'running',
      steps: browserStepsOf([CLICK]),
      lend: { lastAct: { at: 5, kind: 'click', label: 'Edit', text: null } },
    });

    await textsOf();
    screen.getByText('Working on acme.test');
    expect(screen.getAllByText('Pressed Edit')).toHaveLength(1);
  });

  it('folds the older ones, never the last that failed, and opens them in order', async () => {
    show({
      state: 'running',
      steps: browserStepsOf([
        { what: 'open' },
        FAILED,
        ...Array(6).fill({ what: 'type', label: 'Title', characters: 3, lines: 1 }),
      ]),
      lend: {},
    });

    expect((await textsOf())[0]).toBe("Couldn't press Edit, the button was gone");
    const fold = screen.getByRole('button', { name: '3 earlier steps' });
    expect(fold.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(fold);

    screen.getByRole('button', { name: '4 earlier steps, 1 failed' });
    const earlier = await screen.findByRole('list', { name: 'Earlier steps' });
    expect(
      within(earlier)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Started on acme.test',
      "Couldn't press Edit, the button was gone",
      'Typed in Title, 3 characters',
      'Typed in Title, 3 characters',
    ]);
    expect(screen.getAllByText("Couldn't press Edit, the button was gone")).toHaveLength(1);
  });

  it('marks the time between two acts as thinking', async () => {
    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: {} });

    expect(await textsOf()).toEqual(['Pressed Edit', 'Thinking']);
    const current = screen.getByText('Thinking').closest('[aria-current="step"]');
    expect(current?.getAttribute('aria-current')).toBe('step');
  });

  it('never says it works on a site it cannot work on', async () => {
    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: { isAtSignIn: true } });
    expect(await textsOf()).toEqual(['Pressed Edit']);
    screen.getByText('Needs you to sign in to acme.test');
    cleanup();

    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: { isAway: true } });
    await textsOf();
    screen.getByText('The tab is on another site');
    cleanup();

    show({ state: 'running', steps: browserStepsOf([CLICK]) });
    expect(await textsOf()).toEqual(['Pressed Edit']);
    expect(screen.queryByText('Working on acme.test')).toBeNull();
  });

  it('stops the agent from its row, and only while its turn runs', async () => {
    const cancelCurrentTurn = vi.fn(async () => undefined);
    store.setState({ cancelCurrentTurn });
    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: {} });
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    const agentId = aBrowserDelegation({ state: 'running' }).childAgentId;

    act(() => store.setState({ agentTurnState: { [agentId]: RUNNING_TURN } }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));

    await waitFor(() =>
      expect(cancelCurrentTurn).toHaveBeenCalledWith(FIXTURE_SESSION, agentId, 'user'),
    );
  });

  it('never thinks while it stops', async () => {
    store.setState({ cancelCurrentTurn: () => new Promise<undefined>(() => undefined) });
    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: {} });
    const agentId = aBrowserDelegation({ state: 'running' }).childAgentId;
    act(() => store.setState({ agentTurnState: { [agentId]: RUNNING_TURN } }));
    expect(await textsOf()).toEqual(['Pressed Edit', 'Thinking']);

    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));

    await waitFor(() => expect(screen.queryByText('Thinking')).toBeNull());
  });

  it('forgets an early failure when the work ended well', async () => {
    show({ state: 'settled', steps: browserStepsOf([FAILED, CLICK]) });

    const line = await screen.findByRole('button', { name: '2 steps on acme.test, 1 failed' });
    expect(line.parentElement?.querySelector('.ring-idle')).not.toBeNull();
  });

  it('shows every step of finished work after one press', async () => {
    show({ state: 'settled', steps: browserStepsOf(Array(12).fill(CLICK)) });

    fireEvent.click(await screen.findByRole('button', { name: '12 steps on acme.test' }));

    expect(await textsOf()).toHaveLength(12);
  });

  it('closes to one line when the work is over, and opens again', async () => {
    show({ state: 'settled', steps: browserStepsOf([CLICK]) });

    const line = await screen.findByRole('button', { name: '1 step on acme.test' });
    expect(screen.queryByText('Pressed Edit')).toBeNull();

    fireEvent.click(line);
    expect(await textsOf()).toEqual(['Pressed Edit']);
  });

  it('leaves the row of an old session as it was', () => {
    const { container } = show({ state: 'settled' });

    screen.getByText('Done');
    expect(container.querySelector('[data-browser-steps]')).toBeNull();
    expect(screen.queryByText(/on acme.test/)).toBeNull();
  });

  it('shows a name of the page as text and the files under their step', async () => {
    show({
      state: 'running',
      steps: browserStepsOf([
        { what: 'attach', label: 'Images', files: ['a.png', 'b.png', 'c.png', 'd.png', 'e.png'] },
      ]),
      lend: {},
    });

    const files = await screen.findByRole('list', { name: 'Files' });
    expect(within(files).getAllByRole('listitem')).toHaveLength(4);
    within(files).getByText('and 2 more');
  });
});

describe('a question on the page', () => {
  it('is the last step with its answers, and one answer clears both places', async () => {
    stubStoryInvoke({ browser_act_answer: () => null });
    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: { ask: ASK, now: NOW } });
    render(<PaneLine />);

    expect((await textsOf()).at(-1)).toContain(
      'The Scout asks to press "Send refund" on acme.test',
    );
    expect(screen.queryByText('Typing in Description')).toBeNull();
    screen.getByText('Waits for your answer');
    const steps = screen.getByRole('list', { name: 'Steps in the browser' });
    const pane = screen.getByRole('region', { name: 'pane' });
    within(pane).getByRole('button', { name: 'Let it press' });

    fireEvent.click(within(steps).getByRole('button', { name: 'Let it press' }));

    await waitFor(() =>
      expect(screen.queryAllByRole('button', { name: 'Let it press' })).toEqual([]),
    );
  });

  it('stays on the row with its answers after the turn of the agent ended', async () => {
    show({ state: 'paused', steps: browserStepsOf([CLICK]), lend: { ask: ASK } });

    expect((await textsOf()).at(-1)).toContain(
      'The Scout asks to press "Send refund" on acme.test',
    );
    screen.getByRole('button', { name: 'Let it press' });
    screen.getByRole('button', { name: "Don't press" });
    screen.getByText('Waits for your answer');
  });

  it('goes from the row when it is answered over the page', async () => {
    stubStoryInvoke({ browser_act_answer: () => null });
    show({ state: 'running', steps: browserStepsOf([CLICK]), lend: { ask: ASK } });
    render(<PaneLine />);
    await textsOf();

    const pane = screen.getByRole('region', { name: 'pane' });
    fireEvent.click(within(pane).getByRole('button', { name: "Don't press" }));

    await waitFor(() =>
      expect(screen.queryAllByRole('button', { name: "Don't press" })).toEqual([]),
    );
  });

  it('keeps the question and says why when the answer is refused', async () => {
    stubStoryInvoke({
      browser_act_answer: () => {
        throw { kind: 'refused', message: 'tab-gone' };
      },
    });
    const reportError = vi.fn(async () => undefined);
    store.setState({ reportError });
    show({ state: 'running', lend: { ask: ASK } });

    fireEvent.click(await screen.findByRole('button', { name: 'Let it press' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't answer the Scout", sessionId: FIXTURE_SESSION }),
      ),
    );
    screen.getByRole('button', { name: 'Let it press' });
  });

  it('shows the tab when it is not on screen', async () => {
    store.setState({ drawer: null });
    show({ state: 'running', lend: { ask: ASK } });

    fireEvent.click(await screen.findByRole('button', { name: 'Show the tab' }));

    expect(store.getState().drawer).toMatchObject({ kind: 'browser', sessionId: FIXTURE_SESSION });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show the tab' })).toBeNull());
  });
});

describe('the page of the agent', () => {
  it('shows the same steps', async () => {
    const { view, delegation } = seed({
      state: 'running',
      steps: browserStepsOf([CLICK]),
      lend: { now: NOW },
    });
    const agent = anAgent({ id: delegation.childAgentId });
    const session = aSession({ id: FIXTURE_SESSION });
    const Page = () => {
      const { insertions } = useAutoChildChat({
        session,
        agent,
        tree: { kind: 'child', view, delegation },
      });
      const steps = insertions?.find((insertion) => insertion.key.includes('steps'));
      return typeof steps?.node === 'function' ? null : steps?.node;
    };
    render(<Page />);

    expect(await textsOf()).toEqual(['Pressed Edit', 'Typing in Description']);
  });
});
