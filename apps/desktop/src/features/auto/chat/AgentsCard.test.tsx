// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type TelemetryRecord,
} from '@goodboy/types';
import { formatUsd } from '@goodboy/ui';
import { leadSpendOf } from '../../session/timeline/leadSpendOf';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import { aDelegation, aView, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { AutoDelegationLines } from './AutoDelegationLines';
import { AutoTurnCard } from './AutoTurnCard';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type SpecParams = {
  readonly key: string;
  readonly role: string;
  readonly state: AutoDelegation['state'];
  readonly outcome?: AutoDelegation['outcome'];
  readonly summary?: string;
};

const specOf = ({ key, role, state, outcome = null, summary }: SpecParams): AutoDelegation =>
  aDelegation({
    key,
    role,
    state,
    outcome,
    settledAt: state === 'settled' ? 1_000 : null,
    result:
      summary === undefined
        ? null
        : { schemaVersion: 1, declared: { completion: 'done', summary }, verified: {} },
  });

const runningOf = ({ count }: { readonly count: number }): ReadonlyArray<AutoDelegation> =>
  Array.from({ length: count }, (_, index) =>
    specOf({ key: `impl-${index}`, role: 'implementer', state: 'running' }),
  );

const doneOf = ({ count }: { readonly count: number }): ReadonlyArray<AutoDelegation> =>
  Array.from({ length: count }, (_, index) =>
    specOf({
      key: `impl-${index}`,
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      summary: `Rounded totals in ledger-core, part ${index}.`,
    }),
  );

type MountParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly onOpenChild?: (agentId: AgentId) => void;
};

const aCard = ({ delegations, onOpenChild = vi.fn() }: MountParams) => {
  const view = aView({ phase: 'waiting', delegations: [...delegations] });
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  return (
    <ToastProvider>
      <ObjectMenuProvider>
        <AutoTurnCard view={view} delegations={delegations} agents={[]}>
          <AutoDelegationLines
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={delegations}
            agents={[]}
            onOpenChild={onOpenChild}
            onOpenArtifact={vi.fn()}
          />
        </AutoTurnCard>
      </ObjectMenuProvider>
    </ToastProvider>
  );
};

const show = (params: MountParams) => render(aCard(params));

const firstRow = (): HTMLElement => {
  const row = document.querySelector<HTMLElement>('[data-agents-row]');
  if (row === null) {
    throw new Error('The card drew no row.');
  }
  return row;
};

const stubReducedMotion = ({ isReduced }: { readonly isReduced: boolean }) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isReduced && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }));
};

describe('the agents card', () => {
  it.each([1, 3, 10])('draws %i agents as one card with one row each', (count) => {
    show({ delegations: runningOf({ count }) });

    expect(screen.getAllByRole('group', { name: 'Build' })).toHaveLength(1);
    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(count);
    expect(document.querySelectorAll('[data-segment]')).toHaveLength(count);
    expect(screen.queryByText(`0 of ${count} done`)).not.toBeNull();
  });

  it('shows the state, the role, the title, and no model on the row', () => {
    show({ delegations: runningOf({ count: 1 }) });

    const row = firstRow();
    expect(within(row).queryByRole('img', { name: 'Running' })).not.toBeNull();
    expect(within(row).queryByText('Implementer')).not.toBeNull();
    expect(within(row).queryByText('work for impl-0')).not.toBeNull();
    expect(row.textContent).not.toMatch(/Opus|Claude/);
  });

  it('shows the last summary once the agent is done and counts it in the head', () => {
    show({
      delegations: [
        specOf({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
          summary: 'Totals now round once. 4 files, checks pass.',
        }),
        specOf({ key: 'test', role: 'tester', state: 'running' }),
      ],
    });

    expect(screen.queryByText('Totals now round once. 4 files, checks pass.')).not.toBeNull();
    expect(screen.queryByText('1 of 2 done')).not.toBeNull();
    const segments = [...document.querySelectorAll('[data-segment]')].map((node) =>
      node.getAttribute('data-segment'),
    );
    expect(segments).toEqual(['done', 'running']);
  });

  it('opens the agent from its row', () => {
    const onOpenChild = vi.fn();
    show({ delegations: runningOf({ count: 3 }), onOpenChild });

    const [opener] = screen.getAllByRole('button', { name: /^Open work for impl-1/ });
    if (opener === undefined) {
      throw new Error('The row of impl-1 has no opener.');
    }
    fireEvent.click(opener);

    expect(onOpenChild).toHaveBeenCalledWith('agent-impl-1');
  });

  it('says why a failed row failed when the agent gave a reason', () => {
    show({
      delegations: [
        specOf({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'failed',
          summary: 'github.com not reachable',
        }),
      ],
    });

    expect(screen.queryByText(/^Failed: .*github\.com not reachable/)).not.toBeNull();
    expect(document.querySelector('[data-agents-row]')?.getAttribute('data-state')).toBe('failed');
  });

  it('keeps a failed row with no reason on its title, with the state on the mark', () => {
    show({
      delegations: [
        specOf({ key: 'impl', role: 'implementer', state: 'settled', outcome: 'failed' }),
      ],
    });

    const row = firstRow();
    expect(within(row).queryByRole('img', { name: 'Failed' })).not.toBeNull();
    expect(within(row).queryByText('work for impl')).not.toBeNull();
  });
});

const fixtureOf = <Value,>({ value }: { readonly value: unknown }): Value =>
  JSON.parse(JSON.stringify(value));

describe('the facts of a row', () => {
  it('shows the cost of its agent, the same number the head split sums', () => {
    const lead = fixtureOf<Agent>({ value: { id: 'agent-lead', runId: 'run-lead' } });
    const child = fixtureOf<Agent>({
      value: { id: 'agent-impl-0', parentAgentId: 'agent-lead', runId: 'run-impl-0' },
    });
    const records = [
      fixtureOf<TelemetryRecord>({
        value: { kind: 'turn', runId: 'run-lead', estimatedCostUsd: 0.4 },
      }),
      fixtureOf<TelemetryRecord>({
        value: { kind: 'turn', runId: 'run-impl-0', estimatedCostUsd: 1.25 },
      }),
    ];
    useAppStore.setState({
      sessionPhaseRuns: { [FIXTURE_SESSION]: [lead, child] },
      sessionTelemetry: { [FIXTURE_SESSION]: records },
    });
    show({ delegations: runningOf({ count: 1 }) });

    const split = leadSpendOf({
      records,
      agents: [lead, child],
      agentRunHistory: {},
      agentId: lead.id,
    });
    const cost = firstRow().querySelector('[data-agents-cost]');
    expect(cost?.textContent).toBe(formatUsd(split.runUsd - split.ownUsd));
    expect(cost?.textContent).toBe('$1.25');
  });

  it('keeps the cost slot empty when the agent spent nothing yet', () => {
    show({ delegations: runningOf({ count: 1 }) });

    expect(firstRow().querySelector('[data-agents-cost]')?.textContent).toBe('');
  });

  it('never prints a raw tag in the line of a row', () => {
    show({
      delegations: [
        specOf({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'failed',
          summary: 'Lint still red <<step-done id="x" verdict="not_ok">>',
        }),
      ],
    });

    expect(firstRow().textContent).not.toMatch(/verdict|<<|not_ok/);
    expect(screen.queryByText(/^Failed: Lint still red/)).not.toBeNull();
  });

  it('names the failed check when the agent gave no words', () => {
    show({
      delegations: [
        aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'failed',
          settledAt: 1_000,
          result: {
            schemaVersion: 1,
            declared: {},
            verified: { checks: [{ name: 'lint', status: 'fail', source: 'harness' }] },
          },
        }),
      ],
    });

    expect(screen.queryByText('Failed: lint failed')).not.toBeNull();
  });
});

describe('the Lead line of a card', () => {
  const LINES = [
    { key: 'a1', text: 'Starting the rebase in ledger-core.' },
    { key: 'a2', text: 'Tests are green, opening the review.' },
  ];

  const showLead = ({ lines }: { readonly lines: typeof LINES }) => {
    const delegations = runningOf({ count: 1 });
    const view = aView({ phase: 'waiting', delegations: [...delegations] });
    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <AutoTurnCard view={view} delegations={delegations} agents={[]} leadLines={lines}>
            <span />
          </AutoTurnCard>
        </ObjectMenuProvider>
      </ToastProvider>,
    );
  };

  it('folds the in between messages into one faint line with a count', () => {
    showLead({ lines: LINES });

    const lead = screen.getByTestId('card-lead');
    expect(within(lead).queryByText('Starting the rebase in ledger-core.')).not.toBeNull();
    expect(within(lead).queryByText('+1')).not.toBeNull();
    expect(within(lead).queryByText('Tests are green, opening the review.')).toBeNull();
  });

  it('expands to every message on click and folds again', () => {
    showLead({ lines: LINES });

    const toggle = within(screen.getByTestId('card-lead')).getByRole('button');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.queryByText('Tests are green, opening the review.')).not.toBeNull();
    expect(screen.queryByText('Starting the rebase in ledger-core.')).not.toBeNull();

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('draws no line when nothing was folded', () => {
    showLead({ lines: [] });

    expect(screen.queryByTestId('card-lead')).toBeNull();
  });
});

describe('the fold of a settled card', () => {
  it('shows every row up to six', () => {
    show({ delegations: doneOf({ count: 6 }) });

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(6);
    expect(screen.queryByRole('button', { name: /finished/ })).toBeNull();
  });

  it('folds finished rows above six and expands them on request', () => {
    show({ delegations: doneOf({ count: 8 }) });

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(0);
    const toggle = screen.getByRole('button', { name: 'Show 8 finished' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(8);
    expect(
      screen.getByRole('button', { name: 'Hide finished' }).getAttribute('aria-expanded'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Hide finished' }));

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(0);
  });

  it('keeps a problem row visible and folds the done ones', () => {
    show({
      delegations: [
        ...doneOf({ count: 7 }),
        specOf({ key: 'bad', role: 'tester', state: 'settled', outcome: 'failed' }),
      ],
    });

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(1);
    expect(document.querySelector('[data-agents-row]')?.getAttribute('data-state')).toBe('failed');
    expect(screen.queryByRole('button', { name: 'Show 7 finished' })).not.toBeNull();
  });

  it('keeps every row open while one still runs', () => {
    show({
      delegations: [
        ...doneOf({ count: 7 }),
        specOf({ key: 'live', role: 'tester', state: 'running' }),
      ],
    });

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(8);
    expect(screen.queryByRole('button', { name: /finished/ })).toBeNull();
  });
});

describe('the left edge of a card', () => {
  const pushedOf = ({ key }: { readonly key: string }): AutoDelegation =>
    aDelegation({
      key,
      role: 'scribe',
      state: 'settled',
      outcome: 'completed',
      settledAt: 1_000,
      result: {
        schemaVersion: 1,
        declared: { completion: 'done', summary: 'Opened nothing.' },
        verified: {
          publish: {
            mode: 'push',
            state: 'pushed',
            branch: 'ak/ledger-export',
            sha: 'abc1234',
            isConfirmed: true,
          },
        },
      },
    });

  const insetOf = ({ selector }: { readonly selector: string }): Element | null =>
    document.querySelector(selector)?.closest('[data-card-inset]') ?? null;

  it('keeps the pushed row inside the inset the agent rows use', () => {
    show({ delegations: [...runningOf({ count: 1 }), pushedOf({ key: 'ship' })] });

    expect(screen.queryByText('Pushed ak/ledger-export at abc1234')).not.toBeNull();
    expect(insetOf({ selector: '[data-publish-mark]' })).not.toBeNull();
    expect(insetOf({ selector: '[data-agents-mark]' })).not.toBeNull();
    expect(insetOf({ selector: '[data-agents-strip] [data-segment]' })).not.toBeNull();
    expect(insetOf({ selector: '[data-agents-progress]' })).not.toBeNull();
  });

  it('puts the dot of a pushed row in the cell the agent marks use', () => {
    show({ delegations: [...runningOf({ count: 1 }), pushedOf({ key: 'ship' })] });

    const cell = document.querySelector('[data-publish-mark]');
    const mark = document.querySelector('[data-agents-mark]');
    expect(cell?.hasAttribute('data-card-mark-cell')).toBe(true);
    expect(mark?.hasAttribute('data-card-mark-cell')).toBe(true);
  });

  it('keeps the reply line on the same inset', () => {
    const delegations = doneOf({ count: 8 });
    const view = aView({ phase: 'waiting', delegations: [...delegations] });
    const reply = {
      key: 'r1',
      text: 'Approved plan v1',
      at: brandId<IsoDateTime>({ value: '2026-12-07T18:42:00.000Z' }),
    };
    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <AutoTurnCard view={view} delegations={delegations} agents={[]} replies={[reply]}>
            <AutoDelegationLines
              sessionId={FIXTURE_SESSION}
              view={view}
              delegations={delegations}
              agents={[]}
              onOpenChild={vi.fn()}
              onOpenArtifact={vi.fn()}
            />
          </AutoTurnCard>
        </ObjectMenuProvider>
      </ToastProvider>,
    );

    expect(insetOf({ selector: '[data-card-reply] time' })).not.toBeNull();
  });
});

describe('the motion of the card', () => {
  it('lets a row that spawns after the card enter, and a row at first draw stay still', () => {
    stubReducedMotion({ isReduced: false });
    const first = runningOf({ count: 1 });
    const { rerender } = show({ delegations: first });

    expect(document.querySelector('[class*="animate-fade-in"]')).toBeNull();

    const second = aDelegation({ key: 'late', role: 'tester', state: 'running' });
    rerender(aCard({ delegations: [...first, second] }));

    const entered = document.querySelector('[class*="animate-fade-in"]');
    expect(entered?.getAttribute('data-agents-row')).toBe(second.id);
  });

  it('pops the check of an agent that settles while the card is open', () => {
    stubReducedMotion({ isReduced: false });
    const running = runningOf({ count: 1 });
    const { rerender } = show({ delegations: running });

    expect(document.querySelector('[class*="animate-mark-pop"]')).toBeNull();

    rerender(aCard({ delegations: doneOf({ count: 1 }) }));

    expect(document.querySelector('[class*="animate-mark-pop"]')).not.toBeNull();
  });

  it('draws no animation under reduced motion', () => {
    stubReducedMotion({ isReduced: true });
    const first = runningOf({ count: 1 });
    const { rerender } = show({ delegations: first });

    const late = aDelegation({ key: 'late', role: 'tester', state: 'running' });
    rerender(aCard({ delegations: [...first, late] }));
    rerender(aCard({ delegations: [...doneOf({ count: 1 }), late] }));

    expect(document.querySelector('[class*="animate-fade-in"]')).toBeNull();
    expect(document.querySelector('[class*="animate-mark-pop"]')).toBeNull();
  });
});
