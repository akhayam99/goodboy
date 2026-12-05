import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_REGISTRY } from '@goodboy/core/roles';
import { DEFAULT_GROUPS, TASKS } from '@goodboy/core/settings';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type OverrideSettings,
  type Project,
  type Session,
  type TaskModelPreference,
  type WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession, aWorkflowRun } from '@goodboy/types/testing';
import {
  mergeWorkspaceOverrides,
  type WorkspaceOverridesPatch,
} from '../../../../../store/slices/overrides/patchWorkspaceOverrides';
import { chatModelKey } from '../../../../conversation/chatRouting';
import { EveryRunModels } from '../../../../workflows/components/EveryRun/EveryRunModels';
import { DefaultsPanel } from './index';

type WriteRow = (workspaceId: string, overrides: OverrideSettings) => Promise<void>;

const { state } = vi.hoisted(() => ({
  state: {
    workspaceOverrides: {} as Record<string, OverrideSettings>,
    workspaces: [{ id: 'ws-1', name: 'Harborline' }],
    providerProbeSeq: 1,
    providers: [
      { id: 'anthropic', connection: 'connected' },
      { id: 'cursor', connection: 'connected' },
    ],
    projects: [] as ReadonlyArray<Project>,
    sessions: new Array<Session>(),
    settings: {} as Record<string, string>,
    providerLimits: {},
    loadSetting: vi.fn(async (_key: string) => null as string | null),
    saveSetting: vi.fn(async (_key: string, _value: string) => undefined),
    reportError: vi.fn(),
    openStudio: vi.fn(),
    savedProjectModels: Object.fromEntries([]),
    loadSavedProjectModels: vi.fn(async () => undefined),
    applySavedProjectModels: vi.fn(async () => undefined),
    discardSavedProjectModels: vi.fn(async () => undefined),
    writeRow: vi.fn<WriteRow>(async () => undefined),
    patchWorkspaceOverrides: async (_params: {
      workspaceId: string;
      patch: WorkspaceOverridesPatch;
    }): Promise<void> => undefined,
  },
}));

vi.mock('../../../../../store', () => ({
  useAppStore: Object.assign(<T,>(selector: (store: typeof state) => T) => selector(state), {
    getState: () => state,
  }),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

vi.mock('../../../../../shared/components/RoutingPicker', () => ({
  RoutingPicker: ({
    ariaLabel,
    provider,
    model,
    effort,
    recommendation,
    onChange,
    commit,
    onReset,
    overridden,
    footer,
  }: {
    ariaLabel: string;
    provider: string;
    model: string;
    effort: { editable: boolean; value?: string };
    recommendation?: { provider?: string; model?: string };
    onChange: (route: { provider: string; model: string; effort: string }) => void;
    commit?: {
      label: string;
      onCommit: (route: { provider: string; model: string; effort: string }) => void;
    };
    onReset?: () => void;
    overridden?: boolean;
    footer?: ReactNode;
  }) => {
    const held = effort.value ?? 'medium';
    const shownModel = model === '' ? (recommendation?.model ?? '') : model;
    return (
      <>
        <button
          type="button"
          aria-label={`${ariaLabel} provider`}
          onClick={() => onChange({ provider: 'cursor', model: 'composer-2.5', effort: held })}
        >
          {provider}
        </button>
        <button
          type="button"
          aria-label={`${ariaLabel} model`}
          onClick={() => onChange({ provider, model: 'claude-sonnet-4-6', effort: held })}
        >
          {shownModel}
        </button>
        <button
          type="button"
          aria-label={`${ariaLabel} auto`}
          onClick={() => onChange({ provider: '', model: '', effort: held })}
        >
          auto
        </button>
        <button
          type="button"
          aria-label={`${ariaLabel} cheap model`}
          onClick={() => onChange({ provider, model: 'claude-haiku-4-5', effort: held })}
        >
          pick haiku
        </button>
        <button
          type="button"
          aria-label={`${ariaLabel} high effort`}
          disabled={!effort.editable}
          onClick={() => onChange({ provider, model: shownModel, effort: 'high' })}
        >
          {effort.value ?? ''}
        </button>
        {commit != null && (
          <button
            type="button"
            aria-label={`${ariaLabel} commit`}
            onClick={() => commit.onCommit({ provider, model: 'claude-sonnet-4-6', effort: held })}
          >
            {commit.label}
          </button>
        )}
        {onReset != null && overridden === true && (
          <button type="button" aria-label={`${ariaLabel} reset`} onClick={onReset}>
            reset
          </button>
        )}
        {footer}
      </>
    );
  },
}));

const EMPTY_OVERRIDES: OverrideSettings = {
  defaultProviderId: null,
  defaultBranchPrefix: null,
  defaultVerbosity: null,
  providerBindings: null,
  taskModels: null,
  roleModels: null,
  parallelAgents: null,
  providerPool: null,
  attributionFooter: null,
  replyVoice: null,
  replyStyleNote: null,
  replyTemplateFixed: null,
  replyTemplateNoChange: null,
  resolveOnGithub: null,
  resolveCommitStyle: null,
  afterMerge: null,
  defaultBranchTemplate: null,
};

beforeEach(() => {
  state.patchWorkspaceOverrides = ({ workspaceId, patch }) =>
    state.writeRow(
      workspaceId,
      mergeWorkspaceOverrides({
        base: state.workspaceOverrides[workspaceId] ?? EMPTY_OVERRIDES,
        patch,
      }),
    );
  state.workspaceOverrides = { 'ws-1': EMPTY_OVERRIDES };
  state.projects = [];
  state.sessions = [];
  state.savedProjectModels = {};
  state.settings = {};
  state.loadSetting.mockClear();
  state.saveSetting.mockClear();
  state.writeRow.mockReset();
  state.writeRow.mockImplementation(async (workspaceId, overrides) => {
    state.workspaceOverrides = {
      ...state.workspaceOverrides,
      [workspaceId]: overrides,
    };
  });
});

afterEach(cleanup);

const WORKSPACE_ID = 'ws-1' as WorkspaceId;

const roleRow = (label: string): HTMLElement =>
  screen.getByRole('button', { name: (name) => name.startsWith(label) });

const roleSummary = (label: string): HTMLElement => {
  const summary = roleRow(label).querySelector<HTMLElement>('[data-role-summary]');
  if (summary === null) {
    throw new Error(`${label} row has no model summary`);
  }
  return summary;
};

const TASK_LABELS = [
  'Step summaries',
  'Plan drafting',
  'Prose polish',
  'Agent naming',
  'History rewriter',
];

const SONNET_TASK_LABELS: ReadonlySet<string> = new Set(['Plan drafting', 'History rewriter']);

const renderRuns = () => render(<EveryRunModels workspaceId={WORKSPACE_ID} />);

type RunsParams = {
  readonly runs: Session['workflowRuns'];
};

const withRuns = ({ runs }: RunsParams) => {
  state.sessions = [aSession({ workspaceId: WORKSPACE_ID, workflowRuns: runs })];
};

const withPlanRun = () => withRuns({ runs: [aWorkflowRun({ executionMode: 'dynamic' })] });

describe('DefaultsPanel', () => {
  it('leaves the Lead, the roles and the older plan run rows to Every run', () => {
    withPlanRun();
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    expect(
      screen.getAllByRole('region').map((region) => region.getAttribute('aria-label')),
    ).toEqual(['Providers', 'Chat', 'Background tasks']);
    expect(screen.queryByText('Lead')).toBeNull();
    expect(screen.queryByText('Scout')).toBeNull();
    expect(screen.queryByText('Older plan runs')).toBeNull();
    expect(screen.queryByText('Models in older plan runs')).toBeNull();
  });

  it('keeps the one provider rule of ux53 and none of the old routing words', () => {
    withPlanRun();
    const { container } = render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    screen.getByRole('tablist', { name: 'Provider priority' });
    expect(container.textContent).not.toMatch(/Balanced|In order|most room|Send new steps to/);
  });

  it('ignores a plan run of another workspace on Every run', () => {
    state.sessions = [
      aSession({
        workspaceId: brandId<WorkspaceId>({ value: 'ws-2' }),
        workflowRuns: [aWorkflowRun({ executionMode: 'dynamic' })],
      }),
    ];
    renderRuns();

    expect(screen.queryByText('Older plan runs')).toBeNull();
  });

  it('reads the Lead pin from roleModels.auto and marks it Pinned', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: { auto: { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'high' } },
      },
    };
    renderRuns();

    expect(roleRow('Lead').textContent).toContain('Pinned');
    expect(roleRow('Lead').textContent).toContain('Opus 5.5');
  });

  it('keeps the stored keys: the Orchestrator row of older plan runs writes taskModels', () => {
    withPlanRun();
    renderRuns();
    const older = within(screen.getByRole('region', { name: 'Older plan runs' }));

    fireEvent.click(older.getByRole('button', { name: 'Orchestrator routing model' }));
    fireEvent.click(screen.getByRole('button', { name: 'Orchestrator routing high effort' }));

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({
        taskModels: expect.objectContaining({
          workflow_orchestrator: expect.objectContaining({ effort: 'high' }),
        }),
      }),
    );
  });

  it('sums up the provider policy and says the Lead reads the order', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        providerPool: [
          { id: 'cursor', state: 'on' },
          { id: 'anthropic', state: 'backup' },
        ],
      },
    };
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    const trigger = screen.getByRole('button', { name: /Cursor · Claude as backup/ });
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(
      screen.getByText(
        'The Lead reads this order when it picks a provider for a new agent. Backup runs only when no On provider can work.',
      ),
    ).toBeDefined();
  });

  it('reads every connected provider as On while no policy is saved', () => {
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    expect(screen.getByRole('button', { name: /^Claude, Cursor/ })).toBeDefined();
  });

  it('renders every task model row', () => {
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    for (const label of TASK_LABELS) {
      expect(screen.getByText(label)).toBeDefined();
    }
  });

  it('shows the resolved model with an auto status for automatic task preferences', () => {
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    for (const label of TASK_LABELS) {
      expect(screen.getByRole('button', { name: `${label} routing model` }).textContent).toBe(
        SONNET_TASK_LABELS.has(label) ? 'sonnet-5.5' : 'haiku-5.5',
      );
    }
    expect(screen.queryByRole('button', { name: 'Step summaries routing reset' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Planner routing reset' })).toBeNull();
  });

  it('marks a task override as custom and resets it to auto', async () => {
    const { rerender } = render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    expect(screen.queryByRole('button', { name: 'Step summaries routing reset' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Step summaries routing model' }));

    expect(state.writeRow).toHaveBeenCalledWith(
      'ws-1',
      expect.objectContaining({
        taskModels: {
          summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-6' },
        },
      }),
    );

    rerender(<DefaultsPanel workspaceId={'ws-1' as never} />);
    expect(screen.queryByText(/\d pinned$/)).toBeNull();
    const reset = screen.getByRole('button', { name: 'Step summaries routing reset' });
    await waitFor(() => expect(reset.hasAttribute('disabled')).toBe(false));
    fireEvent.click(reset);

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({ taskModels: null }),
    );

    rerender(<DefaultsPanel workspaceId={'ws-1' as never} />);
    expect(screen.queryByRole('button', { name: 'Step summaries routing reset' })).toBeNull();
  });

  it('persists an effort for a task model', () => {
    withPlanRun();
    renderRuns();

    fireEvent.click(screen.getByRole('button', { name: 'Orchestrator routing model' }));
    fireEvent.click(screen.getByRole('button', { name: 'Orchestrator routing high effort' }));

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({
        taskModels: {
          workflow_orchestrator: {
            providerId: 'anthropic',
            model: 'claude-sonnet-4-6',
            effort: 'high',
          },
        },
      }),
    );
  });

  it('drops the effort when the task model has no effort ladder', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        taskModels: {
          summarizer: { providerId: 'anthropic', model: 'sonnet-4.6', effort: 'high' },
        },
      },
    };
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    fireEvent.click(screen.getByRole('button', { name: 'Step summaries routing cheap model' }));

    expect(state.writeRow).toHaveBeenCalledWith(
      'ws-1',
      expect.objectContaining({
        taskModels: {
          summarizer: { providerId: 'anthropic', model: 'claude-haiku-4-5' },
        },
      }),
    );
  });

  it('keeps both task pins when two rows change before a re-render', () => {
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    fireEvent.click(screen.getByRole('button', { name: 'Step summaries routing cheap model' }));
    fireEvent.click(screen.getByRole('button', { name: 'Plan drafting routing cheap model' }));

    const taskModels = state.workspaceOverrides['ws-1']?.taskModels ?? {};
    expect(Object.keys(taskModels).sort()).toEqual(['plan_generation', 'summarizer']);
  });

  it('renders a row per agent role', () => {
    renderRuns();

    expect(screen.getByText('Scout')).toBeDefined();
    expect(screen.getByText('Debugger')).toBeDefined();
    expect(screen.getByText('Planner')).toBeDefined();
    expect(screen.getByText('Reviewer')).toBeDefined();
    expect(screen.getByText('Resolver')).toBeDefined();
    expect(screen.getByText('Generalist')).toBeDefined();
  });

  it('shows what Auto picks on each closed role row', () => {
    renderRuns();

    expect(roleRow('Planner').textContent).toContain('Sonnet 5.5');
    expect(roleRow('Planner').textContent).not.toContain('Opus');
    expect(roleRow('Scout').textContent).toContain('Haiku 5.5');
    expect(roleRow('Planner').getAttribute('aria-expanded')).toBe('false');
  });

  it('names the normal and the large pick on the opened Planner row', () => {
    renderRuns();

    fireEvent.click(roleRow('Planner'));

    const how = screen.getByRole('region', { name: 'How Planner runs' });
    expect(how.textContent).toContain('normal Sonnet 5.5 High');
    expect(how.textContent).toContain('large Opus 5.5 High');
  });

  it('renders an auto role and a pinned set of two in the same shape', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: {
          reviewer: {
            providerId: 'anthropic',
            model: 'claude-opus-5-5',
            effort: 'high',
            models: [
              { providerId: 'anthropic', model: 'claude-opus-5-5' },
              { providerId: 'anthropic', model: 'claude-sonnet-5-5' },
            ],
          },
        },
      },
    };
    renderRuns();

    const shape = /^[A-Za-z0-9. ]+(\+\d)?$/;
    const auto = roleSummary('Planner');
    const pinned = roleSummary('Reviewer');
    expect(auto.textContent).toMatch(shape);
    expect(pinned.textContent).toMatch(shape);
    expect(pinned.textContent).toBe('Opus 5.5+1');
    expect(roleRow('Reviewer').querySelector('[data-role-effort]')?.textContent).toBe('High');
    expect(auto.textContent).not.toContain('+');
    expect(auto.querySelectorAll('svg')).toHaveLength(1);
    expect(pinned.querySelectorAll('svg')).toHaveLength(1);
    expect(auto.firstElementChild?.tagName).toBe('svg');
    expect(pinned.firstElementChild?.tagName).toBe('svg');
  });

  it('opens a role to show how it runs, read only, from the engine', () => {
    renderRuns();

    fireEvent.click(roleRow('Scout'));

    const how = screen.getByRole('region', { name: 'How Scout runs' });
    expect(how.textContent).toContain('Read only');
    expect(how.textContent).toContain(ROLE_REGISTRY.scout.explain.does);
    expect(how.textContent).toContain('Up to 4 scouts, 2 levels');
    expect(how.textContent).toContain('Parallel agents is off in this workspace');
    expect(how.textContent).toContain(
      'Scouts it starts use the same providers as the parent, filtered by your provider order.',
    );
  });

  it('says a planner never splits and launches nothing', () => {
    state.workspaceOverrides = { 'ws-1': { ...EMPTY_OVERRIDES, parallelAgents: true } };
    renderRuns();

    fireEvent.click(roleRow('Planner'));

    const how = screen.getByRole('region', { name: 'How Planner runs' });
    expect(how.textContent).toContain('Never splits');
    expect(how.textContent).toContain('Nothing. It hands the plan to the steps that follow.');
    expect(how.textContent).not.toContain('Parallel agents is off');
  });

  it('starts a role with no set and adds a model to it', () => {
    renderRuns();

    fireEvent.click(roleRow('Planner'));
    const set = screen.getByRole('region', { name: 'Models for planning' });
    expect(set.textContent).toContain('Not set. Auto picks the model');
    fireEvent.click(screen.getByRole('button', { name: 'Add model' }));
    fireEvent.click(screen.getByRole('button', { name: 'Planner add model model' }));
    expect(state.writeRow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Planner add model commit' }));

    expect(state.writeRow).toHaveBeenCalledTimes(1);
    expect(state.writeRow).toHaveBeenCalledWith(
      'ws-1',
      expect.objectContaining({
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-sonnet-4-6',
            effort: 'high',
            models: [{ providerId: 'anthropic', model: 'claude-sonnet-4-6' }],
          },
        },
      }),
    );
  });

  it('shows the effort of the model that runs when a choice overrides the role effort', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-opus-5-5',
            effort: 'high',
            models: [
              { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'low' },
              { providerId: 'anthropic', model: 'claude-sonnet-5-5' },
            ],
          },
        },
      },
    };
    renderRuns();

    expect(roleSummary('Planner').textContent).toBe('Opus 5.5+1');
    expect(roleRow('Planner').querySelector('[data-role-effort]')?.textContent).toBe('Low');
  });

  it('reads an old pin and fallback as a set of two and shows it on the row', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-opus-5',
            effort: 'high',
            fallback: { providerId: 'anthropic', model: 'claude-haiku-4-5' },
          },
        },
      },
    };
    renderRuns();

    expect(roleSummary('Planner').textContent).toBe('Opus 5+1');
    expect(roleRow('Planner').querySelector('[data-role-effort]')?.textContent).toBe('High');
    fireEvent.click(roleRow('Planner'));
    const chips = within(screen.getByRole('list', { name: 'Planner models' })).getAllByRole(
      'group',
    );
    expect(chips.map((chip) => chip.getAttribute('aria-label'))).toEqual([
      'Opus 5, position 1',
      'Haiku 4.5, position 2',
    ]);
  });

  it('moves a model with alt and an arrow, and removes one with backspace', async () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-opus-5-5',
            effort: 'high',
            models: [
              { providerId: 'anthropic', model: 'claude-opus-5-5' },
              { providerId: 'anthropic', model: 'claude-haiku-4-5' },
            ],
          },
        },
      },
    };
    renderRuns();
    fireEvent.click(roleRow('Planner'));

    fireEvent.keyDown(screen.getByRole('group', { name: 'Opus 5.5, position 1' }), {
      key: 'ArrowRight',
      altKey: true,
    });

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-haiku-4-5',
            effort: 'high',
            models: [
              { providerId: 'anthropic', model: 'claude-haiku-4-5' },
              { providerId: 'anthropic', model: 'claude-opus-5-5' },
            ],
          },
        },
      }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Remove Haiku 4.5' }).hasAttribute('disabled'),
      ).toBe(false),
    );
    fireEvent.keyDown(screen.getByRole('group', { name: /^Haiku 4.5, position/ }), {
      key: 'Backspace',
    });

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-opus-5-5',
            effort: 'high',
            models: [{ providerId: 'anthropic', model: 'claude-opus-5-5' }],
          },
        },
      }),
    );
  });

  it('clears the role when its last model is removed', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: {
          reviewer: { providerId: 'anthropic', model: 'claude-opus-5', effort: 'max' },
        },
      },
    };
    renderRuns();
    fireEvent.click(roleRow('Reviewer'));

    fireEvent.click(screen.getByRole('button', { name: 'Remove Opus 5' }));

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({ roleModels: null }),
    );
  });

  it('scrolls to the background task the link came for', () => {
    const scrolled: Array<string | null> = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this.getAttribute('data-default-row'));
    };
    render(<DefaultsPanel workspaceId={'ws-1' as never} focusSection="summarizer" />);
    Element.prototype.scrollIntoView = original;

    expect(scrolled).toEqual(['summarizer']);
  });

  it('strikes out a model that left the catalog and stops at three', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-opus-5-5',
            effort: 'high',
            models: [
              { providerId: 'anthropic', model: 'claude-opus-5-5' },
              { providerId: 'codex', model: 'gpt-6.1-sol' },
              { providerId: 'anthropic', model: 'claude-fable-1' },
            ],
          },
        },
      },
    };
    renderRuns();
    fireEvent.click(roleRow('Planner'));

    const gone = screen.getByRole('group', { name: /position 3, no longer in the catalog$/ });
    expect(gone.textContent).toContain('Not available');
    const add = screen.getByRole('button', { name: 'Up to 3' });
    expect(add.hasAttribute('disabled')).toBe(true);
  });

  it('pins the provider with its model in one write when picked while automatic is selected', () => {
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    fireEvent.click(screen.getByRole('button', { name: 'Step summaries routing provider' }));

    expect(state.writeRow).toHaveBeenCalledTimes(1);
    expect(state.writeRow).toHaveBeenCalledWith(
      'ws-1',
      expect.objectContaining({
        taskModels: {
          summarizer: { providerId: 'cursor', model: 'composer-2.5' },
        },
      }),
    );
  });

  it('draws no empty providers state before the first probe lands', () => {
    const connected = state.providers;
    state.providerProbeSeq = 0;
    state.providers = [];
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);
    expect(screen.queryByText('No providers connected')).toBeNull();
    state.providerProbeSeq = 1;
    cleanup();
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);
    expect(screen.queryByText('No providers connected')).not.toBeNull();
    state.providers = connected;
  });

  it('draws the provider rows when connected providers are known before the first probe', () => {
    state.providerProbeSeq = 0;
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);
    expect(screen.queryByText('Provider order')).not.toBeNull();
    state.providerProbeSeq = 1;
  });

  it('shows the providers and background tasks on one page, with no role row', () => {
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    expect(screen.getByText('Provider order')).toBeDefined();
    screen.getByText('Provider priority');
    expect(screen.getByText('Step summaries')).toBeDefined();
    expect(screen.queryByText('Scout')).toBeNull();
    expect(screen.getAllByRole('tablist').map((list) => list.getAttribute('aria-label'))).toEqual([
      'Provider priority',
    ]);
  });

  it('lays every chat and background task row on the one model grid', () => {
    withPlanRun();
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    const gridRows = document.querySelectorAll('[data-role-grid]');
    const taskCount = DEFAULT_GROUPS.tasks.flatMap((group) => group.members).length;
    expect(gridRows).toHaveLength(1 + taskCount);
    for (const name of ['Chat', 'Background tasks']) {
      const region = screen.getByRole('region', { name });
      expect(region.querySelector('[data-role-grid]') !== null).toBe(true);
    }
  });

  it('points to Accounts for accounts, usage and the picker list', () => {
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    screen.getByText('Accounts, usage and which models show in the picker live in Accounts.');
    fireEvent.click(screen.getByRole('button', { name: 'Open Accounts' }));

    expect(state.openStudio).toHaveBeenCalledWith({
      studio: { kind: 'connections', focus: null },
    });
  });

  it('renders 10 tasks inside their groups, with the run models left to Every run', () => {
    withPlanRun();
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    const tasks = screen.getByRole('region', { name: 'Background tasks' });
    expect(tasks.querySelectorAll('[aria-label$=" routing model"]')).toHaveLength(10);
    expect(within(tasks).queryByText('Older plan runs')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Agents' })).toBeNull();
    for (const group of DEFAULT_GROUPS.tasks) {
      const node = screen.getByRole('group', { name: group.label });
      for (const id of group.members) {
        const task = TASKS.find((candidate) => candidate.id === id);
        expect(node.textContent).toContain(task?.label);
      }
    }
  });

  it('renders 11 roles inside their groups on Every run', () => {
    renderRuns();

    const roles = screen.getByRole('region', { name: 'Roles' });
    expect(within(roles).getAllByRole('button', { expanded: false })).toHaveLength(11);
    expect(within(roles).queryByText('Auto agent')).toBeNull();
    const planner = screen.getByRole('group', { name: 'Explore and plan' });
    expect(planner.textContent).toContain(ROLE_REGISTRY.planner.summary);
  });

  it('clears a task override when auto is picked in the model picker', () => {
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        taskModels: {
          summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-6' },
        },
      },
    };
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    fireEvent.click(screen.getByRole('button', { name: 'Step summaries routing auto' }));

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({ taskModels: null }),
    );
  });

  it('counts only the task overrides the panel can show, and drops the rest on write', () => {
    const storedTaskModels: Readonly<Record<string, TaskModelPreference>> = {
      branch_naming: { providerId: 'anthropic', model: 'claude-sonnet-5' },
      summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-6' },
    };
    state.workspaceOverrides = {
      'ws-1': { ...EMPTY_OVERRIDES, taskModels: storedTaskModels },
    };
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    expect(screen.queryByText('Branch naming')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Models actions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all to Auto' }));
    expect(screen.getByText('Reset 1 pinned model to Auto?')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Step summaries routing auto' }));

    expect(state.writeRow).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({ taskModels: null }),
    );
  });

  it('shows Reset all to Auto as a header button only while something is pinned', () => {
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    expect(screen.queryByRole('button', { name: 'Reset all to Auto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Models actions' })).toBeNull();
  });

  it('counts the pins it shows and resets them, leaving the run models of Every run alone', async () => {
    const roleModels = {
      scout: { providerId: 'anthropic', model: 'claude-sonnet-4-6', effort: 'low' },
      reviewer: { providerId: 'anthropic', model: 'claude-opus-5', effort: 'max' },
    } as const;
    const orchestrator = { providerId: 'anthropic', model: 'claude-opus-5' } as const;
    state.workspaceOverrides = {
      'ws-1': {
        ...EMPTY_OVERRIDES,
        taskModels: {
          summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-6' },
          workflow_orchestrator: orchestrator,
        },
        roleModels,
      },
    };
    render(<DefaultsPanel workspaceId={'ws-1' as never} />);

    expect(screen.queryByText(/\d pinned$/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Models actions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all to Auto' }));
    expect(screen.getByText('Reset 1 pinned model to Auto?')).toBeDefined();
    expect(state.writeRow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }));

    await waitFor(() =>
      expect(state.writeRow).toHaveBeenLastCalledWith(
        'ws-1',
        expect.objectContaining({
          taskModels: { workflow_orchestrator: orchestrator },
          roleModels,
        }),
      ),
    );
  });
  it('counts a saved new-chat model as pinned and resets it with the rest', async () => {
    state.settings = {
      'chat.default_model.ws-1': JSON.stringify({
        provider: 'anthropic',
        model: 'opus-5',
        effort: null,
      }),
    };
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    expect(screen.queryByRole('button', { name: 'Models actions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all to Auto' }));
    expect(screen.getByText('Reset 1 pinned model to Auto?')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }));

    await waitFor(() =>
      expect(state.saveSetting).toHaveBeenLastCalledWith('chat.default_model.ws-1', ''),
    );
  });

  it('saves a new-chat model per workspace in the settings store', () => {
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    fireEvent.click(screen.getByRole('button', { name: 'New chats routing model' }));

    expect(state.saveSetting).toHaveBeenLastCalledWith(
      'chat.default_model.ws-1',
      JSON.stringify({
        provider: 'anthropic',
        model: chatModelKey({ provider: 'anthropic', modelId: 'claude-sonnet-4-6' }),
        effort: null,
      }),
    );
  });

  it('shows a saved new-chat model as overridden and clears it back to Auto', () => {
    state.settings = {
      'chat.default_model.ws-1': JSON.stringify({
        provider: 'anthropic',
        model: 'opus-5',
        effort: 'high',
      }),
    };
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    fireEvent.click(screen.getByRole('button', { name: 'New chats routing reset' }));

    expect(state.saveSetting).toHaveBeenLastCalledWith('chat.default_model.ws-1', '');
  });

  it('pins an effort for new chats on the saved model', () => {
    state.settings = {
      'chat.default_model.ws-1': JSON.stringify({
        provider: 'anthropic',
        model: 'opus-5',
        effort: 'low',
      }),
    };
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    fireEvent.click(screen.getByRole('button', { name: 'New chats routing high effort' }));

    expect(state.saveSetting).toHaveBeenLastCalledWith(
      'chat.default_model.ws-1',
      JSON.stringify({ provider: 'anthropic', model: 'opus-5', effort: 'high' }),
    );
  });

  describe('with a provider turned off', () => {
    const CURSOR_ONLY = [
      { id: 'cursor', state: 'on' },
      { id: 'anthropic', state: 'off' },
    ] as const;

    const OPUS_PIN = { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'high' } as const;

    it('says how many agents pin a model that cannot run and puts only those back to Auto', async () => {
      state.workspaceOverrides = {
        'ws-1': {
          ...EMPTY_OVERRIDES,
          providerPool: CURSOR_ONLY,
          roleModels: {
            planner: OPUS_PIN,
            reviewer: OPUS_PIN,
            scout: { providerId: 'cursor', model: 'composer-2.5', effort: 'low' },
          },
        },
      };
      renderRuns();

      expect(
        screen.getByText(
          "With Cursor as the only provider, 2 of 11 agents use a pin that can't run. Auto picks apply.",
        ),
      ).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: 'Back to Auto for those 2' }));
      const confirm = screen.getByRole('dialog', { name: 'Put 2 agents back to Auto?' });
      expect(state.writeRow).not.toHaveBeenCalled();
      fireEvent.click(within(confirm).getByRole('button', { name: 'Back to Auto' }));

      await waitFor(() =>
        expect(state.writeRow).toHaveBeenLastCalledWith(
          'ws-1',
          expect.objectContaining({
            roleModels: {
              scout: { providerId: 'cursor', model: 'composer-2.5', effort: 'low' },
            },
          }),
        ),
      );
    });

    it('stays quiet while every pin can run', () => {
      state.workspaceOverrides = {
        'ws-1': {
          ...EMPTY_OVERRIDES,
          providerPool: [
            { id: 'anthropic', state: 'on' },
            { id: 'cursor', state: 'on' },
          ],
          roleModels: { planner: OPUS_PIN },
        },
      };
      renderRuns();

      expect(screen.queryByText(/use a pin that can't run/)).toBeNull();
      expect(screen.queryByRole('button', { name: /^Back to Auto for/ })).toBeNull();
    });

    it('marks every row Pinned or Auto and names the skipped pin on a role and a task', () => {
      state.workspaceOverrides = {
        'ws-1': {
          ...EMPTY_OVERRIDES,
          providerPool: CURSOR_ONLY,
          roleModels: { planner: OPUS_PIN },
          taskModels: {
            summarizer: { providerId: 'anthropic', model: 'claude-haiku-4-5' },
          },
        },
      };
      renderRuns();

      expect(roleRow('Planner').textContent).toContain('Pinned');
      expect(roleRow('Scout').textContent).toContain('Auto');
      expect(
        screen.getByRole('img', { name: /^Pinned Opus 5\.5 is skipped: Claude is Off\. Using / }),
      ).toBeDefined();
      cleanup();
      render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

      expect(screen.getAllByText('Pinned')).toHaveLength(1);
      expect(
        screen.getByText(/^Pinned Haiku 4\.5 is skipped: Claude is Off\. Using /),
      ).toBeDefined();
    });
  });

  it('puts the saved-models notice on the page when a project of the workspace had model settings', () => {
    const project = aProject({ workspaceId: WORKSPACE_ID, name: 'payments-api' });
    state.projects = [project];
    state.savedProjectModels = {
      [project.id]: {
        taskModels: { summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-5' } },
        roleModels: null,
      },
    };
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    expect(screen.getByText('Saved model settings from 1 folder no longer apply.')).toBeDefined();
  });

  it('keeps the saved-models notice away when no project had model settings', () => {
    state.projects = [aProject({ workspaceId: WORKSPACE_ID, name: 'payments-api' })];
    state.savedProjectModels = {};
    render(<DefaultsPanel workspaceId={WORKSPACE_ID} />);

    expect(screen.queryByText(/no longer apply/)).toBeNull();
  });
});
