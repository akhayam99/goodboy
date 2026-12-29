// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type IsoDateTime, type SessionDecision } from '@goodboy/types';
import type { SummarizerRound } from '../../../../store/slices/summaries/state';
import type {
  ContextDrawerSection,
  ContextDrawerView,
} from '../../../../store/slices/drawer/state';
import { aDecision } from '../../../../test/aDecision';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  SESSION_ID,
  seedActivityRunScene,
} from '../../../../app/components/MockScene/scenes/activityRunSeed';
import { currentStack } from '../../../../store/slices/navigation/currentStack';
import { ContextDrawer } from '.';
import { summarizerQueues } from '../../../../store/slices/turn/turnHelpers';
import { contextUpdateHint } from './contextUpdateCopy';
import { renderDecisionsSlot } from '@goodboy/core/context';
import { contextReadersOf } from './contextReadersOf';
import { SHOWN_ROLES } from '../../roleVisibility';
import { ROLE_SLOTS } from '../../../context/slotRouting';

type SaveParams = Parameters<(typeof import('@goodboy/db'))['saveSessionDecisions']>[0];

const h = vi.hoisted(() => {
  const ledger: ReadonlyArray<SessionDecision> = [];
  return {
    ledger,
    persistRead: vi.fn(async () => undefined),
    saveSlot: vi.fn(async () => undefined),
    saveDecisions: vi.fn(async (_params: SaveParams) => undefined),
  };
});

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    setSessionContextSeenAt: h.persistRead,
    upsertContextSlot: h.saveSlot,
    listSessionDecisions: async () => h.ledger,
    saveSessionDecisions: h.saveDecisions,
  }),
);

let store: StoryStore;

const contextRows = () => {
  const stack = currentStack(store.getState());
  return stack.entries[stack.index]?.focus.returnRows;
};

beforeAll(async () => {
  store = await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
  seedActivityRunScene();
  h.saveSlot.mockReset();
  h.saveSlot.mockResolvedValue(undefined);
  h.persistRead.mockReset();
  h.persistRead.mockResolvedValue(undefined);
  h.ledger = store.getState().sessionDecisions[SESSION_ID] ?? [];
  h.saveDecisions.mockReset();
  h.saveDecisions.mockImplementation(async ({ decisions }: SaveParams) => {
    h.ledger = h.ledger.map((row) => decisions.find((next) => next.number === row.number) ?? row);
  });
  store.setState({
    slotHistoryCounts: { [SESSION_ID]: { goal: 2, decisions: 2, last_output_summary: 2 } },
  });
});

afterEach(() => {
  cleanup();
  summarizerQueues.delete(SESSION_ID);
});

type MountParams = {
  readonly section?: ContextDrawerSection;
  readonly view?: ContextDrawerView;
  readonly highlight?: ReadonlyArray<number>;
};

const mount = ({ section = 'goal', view = 'current', highlight }: MountParams = {}) =>
  render(
    <ContextDrawer
      sessionId={SESSION_ID}
      section={section}
      view={view}
      {...(highlight !== undefined && { highlight })}
    />,
  );

type SlotValues = {
  readonly goal: string;
  readonly decisions: string;
  readonly summary: string;
};

const setSlots = ({ goal, decisions, summary }: SlotValues) =>
  store.setState({
    sessionSlots: {
      [SESSION_ID]: [
        { key: 'goal', value: goal, enabled: true },
        { key: 'decisions', value: decisions, enabled: true },
        { key: 'last_output_summary', value: summary, enabled: true },
      ],
    },
  });

type LedgerParams = {
  readonly ledger: ReadonlyArray<SessionDecision>;
};

const setLedger = ({ ledger }: LedgerParams) => {
  h.ledger = ledger;
  store.setState({ sessionDecisions: { [SESSION_ID]: ledger } });
};

const AT = brandId<IsoDateTime>({ value: '2026-11-01T10:00:00.000Z' });

const ROUND: SummarizerRound = {
  finishedAt: AT,
  mode: 'turn',
  turns: 3,
  provider: 'anthropic',
  model: 'haiku-4.5',
  effort: 'low',
  inputTokens: 3184,
  outputTokens: 412,
  costUsd: 0.004,
  changed: { goal: true, decisions: 2, summary: true },
};

type StatusParams = {
  readonly status: 'idle' | 'running' | 'error';
};

const setSummarizer = ({ status }: StatusParams) =>
  store.setState({
    summarizerStatus: {
      [SESSION_ID]: {
        status,
        lastUpdate: AT,
        error: null,
        lastAttempt: null,
      },
    },
  });

const updatesButton = (): HTMLElement => screen.getByRole('button', { name: 'Context updates' });

type PartParams = {
  readonly part: string;
};

const partOf = ({ part }: PartParams): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-context-section="${part}"]`);
  if (element === null) {
    throw new Error(`Missing part ${part}`);
  }
  return element;
};

const paleParts = (): ReadonlyArray<string | null> =>
  [...document.querySelectorAll('[data-context-sent="false"]')].map((part) =>
    part.getAttribute('data-context-section'),
  );

type NumberParams = {
  readonly number: number;
};

const rowOf = ({ number }: NumberParams): HTMLElement => {
  const row = document.querySelector<HTMLElement>(`[data-decision="${number}"]`);
  if (row === null) {
    throw new Error(`Missing decision ${number}`);
  }
  return row;
};

const openDecision = ({ number }: NumberParams): void => {
  fireEvent.click(screen.getByRole('button', { name: `Open decision ${number}` }));
};

const statusOf = ({ number }: NumberParams) =>
  store.getState().sessionDecisions[SESSION_ID]?.find((row) => row.number === number)?.status;

const longLedger = ({ count }: { readonly count: number }): ReadonlyArray<SessionDecision> =>
  Array.from({ length: count }, (_, index) =>
    aDecision({
      sessionId: SESSION_ID,
      number: index + 1,
      text: `Northwind rule ${index + 1} `.padEnd(200, 'x'),
    }),
  );

const SLOT_PART = {
  goal: 'goal',
  last_output_summary: 'summary',
  decisions: 'decisions',
  files_touched: 'files',
  open_questions: 'questions',
} as const;

describe('the Context page', () => {
  it('is one page in reading order, with what is only for you under it', () => {
    mount();
    expect(
      [...document.querySelectorAll('[data-context-section]')].map((part) =>
        part.getAttribute('data-context-section'),
      ),
    ).toEqual(['goal', 'summary', 'decisions', 'files', 'questions', 'explanations']);
    screen.getByText(/^Agents read this page with every message\. Updated /);
    within(partOf({ part: 'explanations' })).getByText("agents don't read this");
    screen.getByRole('button', { name: /Copy context/i });
  });

  it.each(contextReadersOf({ roles: SHOWN_ROLES, roleSlots: ROLE_SLOTS }).map((reader) => reader))(
    'turns pale what $label does not get, and only that',
    (reader) => {
      mount();
      fireEvent.click(screen.getByRole('tab', { name: reader.label }));

      expect(paleParts()).toEqual(
        (['goal', 'last_output_summary', 'decisions', 'files_touched', 'open_questions'] as const)
          .filter((slot) => !reader.slots.includes(slot))
          .map((slot) => SLOT_PART[slot]),
      );
    },
  );

  it('says who else gets the same, and about how much it is', () => {
    mount();
    fireEvent.click(screen.getByRole('tab', { name: 'Scout' }));
    screen.getByText(
      /^The Scout gets this with every message, about [\d,]+ tokens\. Same for Docs\.$/,
    );
    expect(partOf({ part: 'decisions' }).textContent).toContain('Not for the Scout');
    fireEvent.click(screen.getByRole('tab', { name: 'Started by the Lead' }));
    screen.getByText(/The Lead writes the rest for each of them\.$/);
  });

  it('draws only the goal of a new session, and still takes a decision', async () => {
    setSlots({ goal: 'Stop crediting an invoice twice.', decisions: '', summary: '' });
    setLedger({ ledger: [] });
    store.setState({ sessionContextItems: { [SESSION_ID]: [] } });
    mount();

    expect(document.querySelectorAll('[data-context-section]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Add a decision' }));
    const field = screen.getByRole('textbox', { name: 'Add a decision' });
    fireEvent.change(field, { target: { value: 'Keep the first backfill read only' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(h.saveDecisions).toHaveBeenCalledOnce());
  });

  it('offers to write an empty goal', () => {
    setSlots({ goal: '', decisions: '', summary: '' });
    mount();
    screen.getByText('Every agent starts from the goal.');
  });

  it('says where a full part ends for the agents, also while the list is folded', () => {
    const ledger = longLedger({ count: 40 });
    setSlots({ goal: 'Credit once.', decisions: renderDecisionsSlot({ ledger }), summary: '' });
    setLedger({ ledger });
    mount();

    const decisions = within(partOf({ part: 'decisions' }));
    const note = decisions.getByText(
      /^The oldest \d+ decisions don't reach the agents, this part is full$/,
    );
    const count = Number(/\d+/.exec(note.textContent ?? '')?.[0]);
    expect(count).toBeGreaterThan(0);
    expect(document.querySelectorAll('[data-decision]')).toHaveLength(12);

    fireEvent.click(decisions.getByRole('button', { name: '28 more' }));
    const cut = document.querySelector('[data-context-cut]');
    expect(
      cut?.parentElement?.querySelector('[data-decision]')?.getAttribute('data-decision'),
    ).toBe(String(count));
  });

  it('folds a long list of questions, and answers only the ones still open', () => {
    store.setState({
      sessionSlots: {
        [SESSION_ID]: [
          {
            key: 'open_questions',
            value: Array.from({ length: 9 }, (_, index) => `- Question ${index + 1}?`).join('\n'),
            enabled: true,
          },
        ],
      },
    });
    mount();
    const questions = within(partOf({ part: 'questions' }));
    expect(questions.getAllByRole('listitem')).toHaveLength(5);
    expect(questions.queryByRole('button', { name: /^Answer/ })).toBeNull();
    fireEvent.click(questions.getByRole('button', { name: '4 more' }));
    expect(questions.getAllByRole('listitem')).toHaveLength(9);
  });

  it('says nothing is left out while there is room', () => {
    mount();
    expect(document.querySelector('[data-context-cut]')).toBeNull();
  });

  it.each(['Goal', 'Decisions', 'Where it stands'])(
    'puts Edit and Versions in one %s menu, reachable with arrows',
    (label) => {
      mount();
      fireEvent.click(screen.getByRole('button', { name: `${label} actions` }));
      const menu = screen.getByRole('menu', { name: `${label} actions` });
      const items = within(menu).getAllByRole('menuitem');
      expect(items.map((item) => item.textContent)).toEqual(['Edit', 'Versions']);
      fireEvent.keyDown(items[0] ?? menu, { key: 'Home' });
      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(items[1]);
    },
  );

  it('opens the versions of a part, and goes back to the page', () => {
    const page = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Where it stands actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Versions' }));
    expect(contextRows()).toMatchObject({
      'context.section': 'summary',
      'context.view': 'versions',
    });
    page.unmount();

    mount({ section: 'summary', view: 'versions' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to Context' }));
    expect(contextRows()).toMatchObject({ 'context.view': 'current' });
  });

  it('keeps a goal draft after failure and saves it on retry', async () => {
    h.saveSlot.mockRejectedValueOnce(new Error('disk full'));
    stubStoryInvoke({ db_execute: { rowsAffected: 1, lastInsertId: 0 } });
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Goal actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const field = screen.getByRole('textbox', { name: 'Goal' });
    fireEvent.change(field, { target: { value: 'Keep Harborline retries idempotent.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.saveSlot).toHaveBeenCalledOnce());
    expect(field.getAttribute('disabled')).toBeNull();
    screen.getByRole('textbox', { name: 'Goal' });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Goal' })).toBeNull());
    screen.getByText('Keep Harborline retries idempotent.');
  });

  it('keeps a summary source draft after failure and saves it on retry', async () => {
    h.saveSlot.mockRejectedValueOnce(new Error('disk full'));
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Where it stands actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const field = screen.getByRole('textbox', { name: 'Session summary source' });
    fireEvent.change(field, { target: { value: '## Next\nKeep Harborline retries idempotent.' } });
    fireEvent.blur(field);
    await waitFor(() => expect(h.saveSlot).toHaveBeenCalledOnce());
    screen.getByRole('textbox', { name: 'Session summary source' });
    fireEvent.blur(field);
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Session summary source' })).toBeNull(),
    );
    screen.getByText('Keep Harborline retries idempotent.');
  });

  it('says a failed update in the line at the top, and retries it there', () => {
    const status = store.getState().summarizerStatus[SESSION_ID];
    if (status === undefined) {
      throw new Error('Missing update status');
    }
    store.setState({
      summarizerStatus: {
        [SESSION_ID]: {
          ...status,
          status: 'error',
          error: 'Context update failed',
          lastAttempt: { turnInput: '', turnOutput: '', workingDir: null },
        },
      },
    });
    summarizerQueues.set(SESSION_ID, { inFlight: true, scheduled: null, queued: [] });
    mount();
    screen.getByText(/The last update didn't work, agents keep the page from /);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(store.getState().summarizerPending[SESSION_ID]?.isUpdateQueued).toBe(true);
    expect(summarizerQueues.get(SESSION_ID)?.queued).toMatchObject([
      { mode: 'consolidate', isRequested: true },
    ]);
  });
});

describe('the decisions of the page', () => {
  it('lists the newest first, marks what is new, and keeps replaced ones under their button', () => {
    mount();
    expect(
      [...document.querySelectorAll('[data-decision]')].map((row) =>
        row.getAttribute('data-decision'),
      ),
    ).toEqual(['7', '6', '4', '2', '1']);
    within(rowOf({ number: 7 })).getByText('New');
    within(rowOf({ number: 1 })).getByText('Changed');
    expect(screen.getAllByText('New')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /^Replaced and withdrawn, some new/ }));
    fireEvent.click(screen.getByRole('tab', { name: /^Replaced/ }));
    within(rowOf({ number: 5 })).getByText('New');
  });

  it('opens one whole, with Edit, Versions and Withdraw', () => {
    mount();
    expect(screen.queryByRole('button', { name: 'Edit decision 2' })).toBeNull();
    openDecision({ number: 2 });

    const row = within(rowOf({ number: 2 }));
    row.getByRole('button', { name: 'Edit decision 2' });
    row.getByRole('button', { name: 'Withdraw decision 2' });
    row.getByText('A check outside the transaction lets two workers credit the same invoice');
    row.getByText(/^Decision 2 · /);
    fireEvent.click(row.getByRole('button', { name: 'Versions' }));
    expect(contextRows()).toMatchObject({
      'context.section': 'decisions',
      'context.view': 'versions',
    });
  });

  it('opens the one a search asked for, also past the fold', () => {
    setLedger({ ledger: longLedger({ count: 20 }) });
    mount({ section: 'decisions', highlight: [2] });

    screen.getByRole('button', { name: 'Close decision 2' });
    expect(rowOf({ number: 2 }).className).toContain('bg-selected');
  });

  it('opens the asked one once: closed by you, it stays closed when the decisions change', async () => {
    const ledger = longLedger({ count: 4 });
    setLedger({ ledger });
    mount({ section: 'decisions', highlight: [2] });
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    fireEvent.click(screen.getByRole('button', { name: 'Close decision 2' }));
    act(() => setLedger({ ledger: longLedger({ count: 5 }) }));

    await screen.findByRole('button', { name: 'Open decision 5' });
    screen.getByRole('button', { name: 'Open decision 2' });
  });

  it('withdraws after the write, keeps Undo after a failed restore and retries it', async () => {
    mount();
    openDecision({ number: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw decision 7' }));
    const label = 'Undo withdraw of decision 7';
    const undo = await screen.findByRole('button', { name: label });
    h.saveDecisions.mockRejectedValueOnce(new Error('disk full'));
    fireEvent.click(undo);
    await waitFor(() => expect(h.saveDecisions).toHaveBeenCalledTimes(2));
    expect(statusOf({ number: 7 })).toBe('withdrawn');

    fireEvent.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(screen.queryByRole('button', { name: label })).toBeNull());
    expect(statusOf({ number: 7 })).toBe('active');
  });

  it('restores all with one Undo when more than one was withdrawn', async () => {
    mount();
    for (const number of [7, 6]) {
      openDecision({ number });
      fireEvent.click(screen.getByRole('button', { name: `Withdraw decision ${number}` }));
      await screen.findByRole('button', { name: `Undo withdraw of decision ${number}` });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo all' })).toBeNull());
    expect([statusOf({ number: 7 }), statusOf({ number: 6 })]).toEqual(['active', 'active']);
  });

  it('restores a decision withdrawn on a previous visit', async () => {
    h.ledger = h.ledger.map((row) =>
      row.number === 7 ? { ...row, status: 'withdrawn', closedBy: 'user' } : row,
    );
    store.setState({ sessionDecisions: { [SESSION_ID]: h.ledger } });
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Replaced and withdrawn/ }));
    const removed = document.querySelector<HTMLElement>('[data-decision="7"]');
    if (removed === null) {
      throw new Error('Missing decision 7');
    }
    fireEvent.click(within(removed).getByRole('button', { name: 'Restore' }));
    await waitFor(() =>
      expect(
        store.getState().sessionDecisions[SESSION_ID]?.find((row) => row.number === 7)?.status,
      ).toBe('active'),
    );
  });

  it('shows no marks for a session whose first look is now', () => {
    const now = brandId<IsoDateTime>({ value: new Date().toISOString() });
    store.setState({
      sessionDecisionsBaseline: {},
      sessionContextSeenAt: { [SESSION_ID]: now },
    });
    mount({ section: 'decisions' });
    expect(screen.queryByText('New')).toBeNull();
  });

  it('highlights the rows Activity opened it on, opening the closed group when needed', () => {
    const { container } = mount({ section: 'decisions', highlight: [3, 7] });
    const highlighted = [...container.querySelectorAll('[data-decision].bg-selected')].map((node) =>
      node.getAttribute('data-decision'),
    );
    expect(highlighted.sort()).toEqual(['3', '7']);
    screen.getByText('Detect duplicates by hashing the payload');
  });

  it('keeps the closed group shut when no highlight asks for it', () => {
    mount({ section: 'decisions' });
    expect(screen.queryByText('Detect duplicates by hashing the payload')).toBeNull();
  });

  it('keeps the decisions readable but not editable while the context updates', () => {
    setSummarizer({ status: 'running' });
    mount({ section: 'decisions' });
    openDecision({ number: 7 });
    expect(screen.queryByRole('button', { name: 'Edit decision 7' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Withdraw decision 7' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Goal actions' }));
    expect(screen.getByRole('menuitem', { name: 'Edit' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
  });

  it('opens a link in a decision without toggling the row, and still toggles by text and keyboard', () => {
    setLedger({
      ledger: [
        aDecision({
          sessionId: SESSION_ID,
          number: 1,
          text: 'Preview the build at [localhost:5173](http://localhost:5173/) before merging',
        }),
      ],
    });
    const { container } = mount({ section: 'decisions' });
    const row = container.querySelector<HTMLElement>('[data-decision="1"]');
    if (row === null) {
      throw new Error('Missing decision 1');
    }
    const toggle = within(row).getByRole('button', { name: 'Open decision 1' });
    expect(toggle.closest('a')).toBeNull();
    expect(row.querySelector('button a')).toBeNull();
    const link = within(row).getByRole('link', { name: 'localhost:5173' });
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(within(row).getByText(/Preview the build at/));
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('the updates of the page', () => {
  it('tells the last round: model, usage and what changed', () => {
    setSummarizer({ status: 'idle' });
    store.setState({
      summarizerRounds: { [SESSION_ID]: ROUND },
      summarizerPending: { [SESSION_ID]: { turns: 2, isUpdateQueued: false } },
    });
    mount();
    fireEvent.click(updatesButton());
    expect(screen.getByRole('definition', { name: 'Last update' }).textContent).toContain(
      'after 3 replies',
    );
    expect(screen.getByRole('definition', { name: 'Model' }).textContent).toContain(
      'Haiku 4.5 · low effort',
    );
    expect(screen.getByRole('definition', { name: 'Used' }).textContent).toBe(
      '3,184 in · 412 out · about <$0.01',
    );
    expect(screen.getByRole('definition', { name: 'Changed' }).textContent).toBe(
      'Goal, 2 decisions, Where it stands',
    );
    fireEvent.click(screen.getByRole('button', { name: '2 decisions' }));
    expect(contextRows()).toMatchObject({ 'context.section': 'decisions' });
  });

  it('queues Update now in the session queue and shows it as queued', () => {
    setSummarizer({ status: 'idle' });
    store.setState({ summarizerRounds: { [SESSION_ID]: ROUND } });
    summarizerQueues.set(SESSION_ID, { inFlight: true, scheduled: null, queued: [] });
    mount();
    fireEvent.click(updatesButton());
    fireEvent.click(screen.getByRole('button', { name: 'Update now' }));
    expect(store.getState().summarizerPending[SESSION_ID]?.isUpdateQueued).toBe(true);
    expect(screen.getByRole('button', { name: 'Queued' }).hasAttribute('disabled')).toBe(true);
  });

  it('says it is updating while the summarizer writes', () => {
    setSummarizer({ status: 'running' });
    mount();
    screen.getByText('Agents read this page with every message. Updating…');
  });

  it('says how many replies wait for the next update', () => {
    expect(contextUpdateHint({ phase: 'running', pendingTurns: 0, hasContext: true })).toBe('');
    expect(contextUpdateHint({ phase: 'failed', pendingTurns: 0, hasContext: true })).toBe('');
    expect(contextUpdateHint({ phase: 'idle', pendingTurns: 2, hasContext: true })).toBe(
      '2 new replies since the last update.',
    );
  });

  it('sends Change model to the step summaries row in Models', () => {
    setSummarizer({ status: 'idle' });
    mount();
    fireEvent.click(updatesButton());
    fireEvent.click(screen.getByRole('button', { name: 'Change model' }));
    expect(store.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'models',
      section: null,
    });
  });
});
