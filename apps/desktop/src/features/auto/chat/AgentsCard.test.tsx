// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { EMPTY_DURATION_HISTORY, type DurationHistory } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type ProviderId,
  type ProviderRunId,
  type TelemetryRecord,
  type WorkspaceId,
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
import type { ExecutedAgentRouting } from '../../../store/slices/turn/executedAgentRouting';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import { agentKindPalette } from '../../session/agent-kind';
import { WorkTimeProvider } from '../../workTreeModel/components/WorkTimeProvider';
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
  readonly spans?: ReadonlyArray<MeasuredTurnSpan>;
  readonly runs?: ReadonlyArray<RunRecord>;
  readonly history?: DurationHistory;
};

type RunRecord = {
  readonly key: string;
  readonly provider: ProviderId;
  readonly model: string;
};

type RunIdParams = {
  readonly run: RunRecord;
  readonly index: number;
};

const runIdOf = ({ run, index }: RunIdParams): ProviderRunId =>
  brandId<ProviderRunId>({ value: `run-${run.key}-${index}` });

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });

const aCard = ({
  delegations,
  onOpenChild = vi.fn(),
  spans = [],
  runs = [],
  history = EMPTY_DURATION_HISTORY,
}: MountParams) => {
  const agentRunHistory: Record<AgentId, ReadonlyArray<ProviderRunId>> = {};
  const runRouting: Record<AgentId, Record<ProviderRunId, ExecutedAgentRouting>> = {};
  for (const [index, run] of runs.entries()) {
    const agentId = brandId<AgentId>({ value: `agent-${run.key}` });
    const runId = runIdOf({ run, index });
    agentRunHistory[agentId] = [...(agentRunHistory[agentId] ?? []), runId];
    runRouting[agentId] = {
      ...runRouting[agentId],
      [runId]: { provider: run.provider, model: run.model, effort: null, route: null },
    };
  }
  const hasFailure = delegations.some((delegation) => delegation.outcome === 'failed');
  const view = aView({
    phase: hasFailure ? 'answering' : 'waiting',
    delegations: [...delegations],
  });
  useAppStore.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    sessionTurnSpans: { [FIXTURE_SESSION]: spans },
    agentRunHistory,
    runRouting,
    workspaceDurationHistory: { [WORKSPACE]: history },
  });
  return (
    <ToastProvider>
      <ObjectMenuProvider>
        <WorkTimeProvider sessionId={FIXTURE_SESSION} workspaceId={WORKSPACE}>
          <AutoTurnCard
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={delegations}
            agents={[]}
          >
            <AutoDelegationLines
              sessionId={FIXTURE_SESSION}
              view={view}
              delegations={delegations}
              agents={[]}
              onOpenChild={onOpenChild}
              onOpenArtifact={vi.fn()}
            />
          </AutoTurnCard>
        </WorkTimeProvider>
      </ObjectMenuProvider>
    </ToastProvider>
  );
};

const show = (params: MountParams) => render(aCard(params));

const firstRow = (): HTMLElement => {
  const row = document.querySelector<HTMLElement>('[data-agent-frame]');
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
    expect(document.querySelectorAll('[data-agents-strip]')).toHaveLength(0);
    expect(screen.queryByText(`0 of ${count} done`)).not.toBeNull();
  });

  it('shows the role and the state on the head line, and the title on the line below', () => {
    show({ delegations: runningOf({ count: 1 }) });

    const row = firstRow();
    expect(within(row).queryByText('Running')).not.toBeNull();
    expect(within(row).queryByText('Implementer')).not.toBeNull();
    expect(row.querySelector('[data-agent-node]')?.getAttribute('data-agent-node')).toBe('running');
    const state = row.querySelector('[data-agents-state]');
    expect(state?.getAttribute('data-agents-state')).toBe('running');
    expect(state?.parentElement?.nextElementSibling?.textContent).toContain('work for impl-0');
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
    const rings = [...document.querySelectorAll('[data-agent-frame]')].map(
      (row) => row.querySelector('[data-ring]')?.getAttribute('data-ring') ?? 'none',
    );
    expect(rings).toEqual(['none', 'indeterminate']);
  });

  it('never says Needs you in the head when every row is done', () => {
    show({
      delegations: [
        specOf({ key: 'a', role: 'implementer', state: 'settled', outcome: 'blocked' }),
        aDelegation({
          key: 'b',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
          settledAt: 2_000,
          replaces: 'delegation-a',
        }),
      ],
    });

    expect(screen.queryByText('2 of 2 done')).not.toBeNull();
    expect(screen.queryByText('Needs you')).toBeNull();
  });

  it('says Needs you in the head when a row still waits for you', () => {
    show({
      delegations: [
        specOf({ key: 'a', role: 'implementer', state: 'settled', outcome: 'blocked' }),
        specOf({ key: 'b', role: 'tester', state: 'settled', outcome: 'completed' }),
      ],
    });

    expect(screen.queryByText('1 of 2 done')).not.toBeNull();
    expect(screen.queryAllByText('Needs you').length).toBeGreaterThan(0);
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

    expect(screen.queryByText(/github\.com not reachable/)).not.toBeNull();
    expect(document.querySelector('[data-agents-row]')?.getAttribute('data-state')).toBe('failed');
  });

  it('keeps a failed row with no reason on its title, with the state on the mark', () => {
    show({
      delegations: [
        specOf({ key: 'impl', role: 'implementer', state: 'settled', outcome: 'failed' }),
      ],
    });

    const row = firstRow();
    expect(row.querySelector('[data-agents-state]')?.textContent).toBe('Failed');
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
        value: {
          kind: 'turn',
          runId: 'run-lead',
          provider: 'anthropic',
          model: 'claude-sonnet-5-5',
          estimatedCostUsd: 0.4,
        },
      }),
      fixtureOf<TelemetryRecord>({
        value: {
          kind: 'turn',
          runId: 'run-impl-0',
          provider: 'anthropic',
          model: 'claude-sonnet-5-5',
          estimatedCostUsd: 1.25,
        },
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

    expect(firstRow().querySelector('[data-agents-cost]')).toBeNull();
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
    expect(screen.queryByText(/^Lint still red/)).not.toBeNull();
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

    expect(screen.queryByText('lint failed')).not.toBeNull();
  });
});

describe('the Lead line of a card', () => {
  const LINES = [
    { key: 'a1', text: 'Starting the rebase in ledger-core.', atMs: 1 },
    { key: 'a2', text: 'Tests are green, opening the review.', atMs: 2 },
  ];

  const showLead = ({ lines }: { readonly lines: typeof LINES }) => {
    const delegations = runningOf({ count: 1 });
    const view = aView({ phase: 'waiting', delegations: [...delegations] });
    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <AutoTurnCard
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={delegations}
            agents={[]}
            leadLines={lines}
          >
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

  it('draws the head and every row inside one frame, with the rows in one list', () => {
    show({ delegations: [...runningOf({ count: 1 }), pushedOf({ key: 'ship' })] });

    expect(screen.queryByText('Pushed ak/ledger-export at abc1234')).not.toBeNull();
    const frame = screen.getByRole('group', { name: 'Build' });
    expect(frame.querySelector('[data-agents-card-head]')).not.toBeNull();
    expect(frame.querySelectorAll('ol[aria-label="Delegations"] > li').length).toBeGreaterThan(1);
  });

  it('puts a pushed row in the text column of the agent rows, not under the node column', () => {
    show({ delegations: [...runningOf({ count: 1 }), pushedOf({ key: 'ship' })] });

    const pushed = document.querySelector('[data-publish-mark]');
    const frame = pushed?.closest('[data-publish-run]');
    expect(frame).not.toBeNull();
    expect(frame?.querySelector('[data-agent-node]')).toBeNull();
    expect(frame?.parentElement?.getAttribute('aria-label')).toBe('Delegations');
  });

  it('keeps the reply line inside the card frame', () => {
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
          <AutoTurnCard
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={delegations}
            agents={[]}
            replies={[reply]}
          >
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

    const card = screen.getByRole('group', { name: 'Build' });
    expect(card.querySelector('[data-card-reply] time')).not.toBeNull();
  });
});

describe('which agent did what', () => {
  const MINUTE_MS = 60_000;

  type SpanParams = {
    readonly key: string;
    readonly provider: MeasuredTurnSpan['provider'];
    readonly model: string;
  };

  const spanOf = ({ key, provider, model }: SpanParams): MeasuredTurnSpan => ({
    agentId: brandId<AgentId>({ value: `agent-${key}` }),
    parentAgentId: null,
    agentStatus: null,
    workflowRunId: null,
    isOrchestratedRunDone: false,
    stepRole: 'implementer',
    provider,
    model,
    effort: null,
    startedAtMs: 0,
    endedAtMs: 2 * MINUTE_MS,
    endReason: 'succeeded',
    costUsd: null,
    touchedMountIds: null,
  });

  const done = ({ key, role }: { readonly key: string; readonly role: string }) =>
    specOf({
      key,
      role,
      state: 'settled',
      outcome: 'completed',
      summary: `Finished ${key} in ledger-core.`,
    });

  const rowOf = ({ key }: { readonly key: string }): HTMLElement => {
    const row = document.querySelector<HTMLElement>(`[data-agent-frame="delegation-${key}"]`);
    if (row === null) {
      throw new Error(`The card drew no row for ${key}.`);
    }
    return row;
  };

  it('gives two roles their own icon', () => {
    show({
      delegations: [
        done({ key: 'impl', role: 'implementer' }),
        done({ key: 'fix', role: 'ci-fixer' }),
      ],
    });

    const roleCellOf = ({ key }: { readonly key: string }): HTMLElement => {
      const cell = rowOf({ key }).querySelector<HTMLElement>('[data-agent-node]');
      if (cell === null) {
        throw new Error(`The row of ${key} drew no role mark.`);
      }
      return cell;
    };
    const implCell = roleCellOf({ key: 'impl' });
    const fixCell = roleCellOf({ key: 'fix' });

    expect(agentKindPalette({ kind: 'implementer' }).icon).not.toBe(
      agentKindPalette({ kind: 'ci-fixer' }).icon,
    );
    expect(implCell.querySelector('svg')).not.toBeNull();
    expect(implCell.querySelector('svg')?.outerHTML).not.toBe(
      fixCell.querySelector('svg')?.outerHTML,
    );
  });

  const lightOf = ({ key }: { readonly key: string }): HTMLElement => {
    const inner = rowOf({ key }).querySelector<HTMLElement>('[data-agents-row]');
    if (inner === null) {
      throw new Error(`The row of ${key} drew no light.`);
    }
    return inner;
  };

  it('draws one press surface per agent that holds the role mark and the text', () => {
    show({
      delegations: [
        done({ key: 'impl', role: 'implementer' }),
        done({ key: 'fix', role: 'ci-fixer' }),
      ],
    });

    const surfaces = rowOf({ key: 'impl' }).querySelectorAll('[data-row]');
    expect(surfaces).toHaveLength(1);
    const surface = surfaces[0];
    expect(surface?.querySelector('[data-agent-node]')).not.toBeNull();
    expect(surface?.querySelector('[data-agents-state]')).not.toBeNull();
    expect(surface?.querySelectorAll('button[aria-label^="Open "]')).toHaveLength(1);
  });

  it('lights the row that is hovered or focused, and no other', () => {
    show({
      delegations: [
        done({ key: 'impl', role: 'implementer' }),
        done({ key: 'fix', role: 'ci-fixer' }),
      ],
    });

    expect(lightOf({ key: 'impl' }).getAttribute('data-linked')).toBe('false');

    fireEvent.mouseEnter(lightOf({ key: 'impl' }));

    expect(lightOf({ key: 'impl' }).getAttribute('data-linked')).toBe('true');
    expect(lightOf({ key: 'fix' }).getAttribute('data-linked')).toBe('false');

    fireEvent.mouseLeave(lightOf({ key: 'impl' }));

    expect(lightOf({ key: 'impl' }).getAttribute('data-linked')).toBe('false');

    fireEvent.focus(lightOf({ key: 'fix' }));

    expect(lightOf({ key: 'fix' }).getAttribute('data-linked')).toBe('true');
  });

  it('shows the provider and model each agent really ran with, from its run record', () => {
    show({
      delegations: [
        done({ key: 'impl', role: 'implementer' }),
        done({ key: 'test', role: 'tester' }),
      ],
      runs: [
        { key: 'impl', provider: 'codex', model: 'gpt-5.5' },
        { key: 'test', provider: 'anthropic', model: 'claude-sonnet-5-5' },
      ],
    });

    const modelOf = ({ key }: { readonly key: string }) =>
      rowOf({ key }).querySelector('[data-agents-model]')?.textContent;
    expect(modelOf({ key: 'impl' })).toBe('GPT-5.5');
    expect(modelOf({ key: 'test' })).toBe('Sonnet 5.5');
  });

  it('prefers the run record to the routing, and shows the routing before any run exists', () => {
    show({
      delegations: [
        specOf({ key: 'impl', role: 'implementer', state: 'running' }),
        aDelegation({
          key: 'rev',
          role: 'reviewer',
          state: 'running',
          routing: { provider: 'codex', model: 'gpt-5.5' },
        }),
      ],
      runs: [{ key: 'impl', provider: 'codex', model: 'gpt-5.5' }],
    });

    const modelOf = ({ key }: { readonly key: string }) =>
      rowOf({ key }).querySelector('[data-agents-model]')?.textContent;
    expect(modelOf({ key: 'impl' })).toBe('GPT-5.5');
    expect(modelOf({ key: 'rev' })).toBe('GPT-5.5');
  });

  it('names the provider that works now on the row and in the head, not the one that refused', () => {
    show({
      delegations: [
        aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'running',
          routing: { provider: 'codex', model: 'gpt-5.5' },
        }),
      ],
      spans: [spanOf({ key: 'impl', provider: 'cursor', model: 'sonnet-5.5' })],
      runs: [
        { key: 'impl', provider: 'cursor', model: 'sonnet-5.5' },
        { key: 'impl', provider: 'codex', model: 'gpt-5.5' },
      ],
    });

    expect(firstRow().querySelector('[data-agents-model]')?.textContent).toBe('GPT-5.5');
    const head = document.querySelector('[data-agents-providers]');
    expect(head?.querySelector('[data-provider="codex"]')).not.toBeNull();
    expect(head?.querySelector('[data-provider="cursor"]')).toBeNull();
  });

  it('shows the provider alone when the record has no model', () => {
    show({
      delegations: [
        aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'running',
          routing: { provider: 'codex', model: null },
        }),
      ],
    });

    expect(firstRow().querySelector('[data-agents-model]')?.textContent).toBe('Codex');
  });

  it('shows nothing guessed when no provider is recorded', () => {
    show({
      delegations: [
        aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'running',
          routing: { provider: null, model: null },
        }),
      ],
    });

    expect(firstRow().querySelector('[data-agents-model]')?.textContent).toBe('');
  });

  it('puts a failed agent as its reason on the row and its state at the end', () => {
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

    const row = firstRow();
    expect(within(row).queryByText(/github\.com not reachable/)).not.toBeNull();
    const end = row.querySelector('[data-agents-state]');
    expect(end?.getAttribute('data-agents-state')).toBe('failed');
    expect(end?.textContent).toBe('Failed');
    expect(end?.nextElementSibling).toBeNull();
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

describe('the ring around the role icon of a row', () => {
  const MINUTE_MS = 60_000;
  const CIRCUMFERENCE = 2 * Math.PI * 13;
  const ROUTING = { provider: 'anthropic', model: 'claude-sonnet-5-5' } as const;

  const ringOf = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-agent-frame] [data-ring]');

  const historyOf = (): DurationHistory => ({
    ...EMPTY_DURATION_HISTORY,
    steps: [4, 6, 8, 10, 12].map((minutes) => ({
      role: 'implementer',
      provider: ROUTING.provider,
      model: ROUTING.model,
      effort: null,
      activeMs: minutes * MINUTE_MS,
      costUsd: 1,
      endedAtMs: Date.now(),
    })),
    orchestratedRuns: [],
  });

  const spanOf = (): MeasuredTurnSpan => ({
    agentId: brandId<AgentId>({ value: 'agent-impl' }),
    parentAgentId: null,
    agentStatus: null,
    workflowRunId: null,
    isOrchestratedRunDone: false,
    stepRole: 'implementer',
    provider: ROUTING.provider,
    model: ROUTING.model,
    effort: null,
    startedAtMs: Date.now() - 20 * MINUTE_MS,
    endedAtMs: Date.now() - 18 * MINUTE_MS,
    endReason: 'succeeded',
    costUsd: null,
    touchedMountIds: null,
  });

  it('fills a determinate ring with the share of the expected time a running agent used', () => {
    show({
      delegations: [
        aDelegation({ key: 'impl', role: 'implementer', state: 'running', routing: ROUTING }),
      ],
      spans: [spanOf()],
      history: historyOf(),
    });

    const ring = ringOf();
    const share = Number(
      ring?.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')?.split(' ')[0],
    );
    expect(ring?.getAttribute('data-ring')).toBe('determinate');
    expect(ring?.getAttribute('data-tone')).toBe('neutral');
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(CIRCUMFERENCE);
  });

  it('turns a short arc when a running agent has no estimate', () => {
    show({ delegations: runningOf({ count: 1 }) });

    expect(ringOf()?.getAttribute('data-ring')).toBe('indeterminate');
  });

  it('draws a full warning ring when the agent needs you', () => {
    show({ delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'paused' })] });

    expect(document.querySelector('[data-agents-row]')?.getAttribute('data-state')).toBe(
      'needsYou',
    );
    expect(ringOf()?.getAttribute('data-tone')).toBe('warning');
    expect(ringOf()?.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `${CIRCUMFERENCE} ${CIRCUMFERENCE}`,
    );
  });

  it('draws a full danger ring when the agent failed', () => {
    show({
      delegations: [
        specOf({ key: 'impl', role: 'implementer', state: 'settled', outcome: 'failed' }),
      ],
    });

    expect(ringOf()?.getAttribute('data-tone')).toBe('danger');
    expect(ringOf()?.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `${CIRCUMFERENCE} ${CIRCUMFERENCE}`,
    );
  });

  it('draws no ring around a done, stopped or queued agent', () => {
    show({
      delegations: [
        ...doneOf({ count: 1 }),
        specOf({ key: 'stop', role: 'tester', state: 'settled', outcome: 'stopped' }),
        aDelegation({ key: 'wait', role: 'reviewer', state: 'accepted' }),
      ],
    });

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(3);
    expect(ringOf()).toBeNull();
  });

  it('keeps the arc of an agent with no estimate still under reduced motion', () => {
    stubReducedMotion({ isReduced: true });
    show({ delegations: runningOf({ count: 1 }) });

    expect(ringOf()?.querySelector('[data-ring-arc]')).not.toBeNull();
    expect(ringOf()?.querySelector('animateTransform')).toBeNull();
  });
});

describe('the providers of the card head', () => {
  it('shows each provider once, as a glyph next to the agent count', () => {
    show({
      delegations: [
        aDelegation({
          key: 'a',
          role: 'implementer',
          state: 'running',
          routing: { provider: 'codex', model: 'gpt-5.5' },
        }),
        aDelegation({
          key: 'b',
          role: 'reviewer',
          state: 'running',
          routing: { provider: 'codex', model: 'gpt-5.5' },
        }),
        aDelegation({
          key: 'c',
          role: 'tester',
          state: 'running',
          routing: { provider: 'anthropic', model: 'claude-sonnet-5-5' },
        }),
      ],
    });

    const providers = [...document.querySelectorAll('[data-agents-providers] [data-provider]')].map(
      (node) => node.getAttribute('data-provider'),
    );
    expect(providers).toEqual(['codex', 'anthropic']);
  });

  it('draws no providers when no agent has one recorded', () => {
    show({
      delegations: [
        aDelegation({
          key: 'a',
          role: 'implementer',
          state: 'running',
          routing: { provider: null, model: null },
        }),
      ],
    });

    expect(document.querySelector('[data-agents-providers]')).toBeNull();
  });

  it('puts the glyph of the provider before the model on its row', () => {
    show({
      delegations: [
        aDelegation({
          key: 'a',
          role: 'implementer',
          state: 'running',
          routing: { provider: 'codex', model: 'gpt-5.5' },
        }),
      ],
    });

    const group = firstRow().querySelector('[data-agents-provider]');
    expect(group?.getAttribute('data-agents-provider')).toBe('codex');
    expect(group?.querySelector('svg')).not.toBeNull();
    expect(group?.lastElementChild?.hasAttribute('data-agents-model')).toBe(true);
  });
});
