// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  brandId,
  DEFAULT_WORKFLOW_RULES,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type Session,
  type TelemetryRecord,
  type TelemetryRecordId,
  type WorkflowId,
  type WorkflowRun,
  type WorkflowRunId,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { withoutKeys } from '../../../../store/slices/workflows/patchWorkflowRun';
import { LEVEL_COPY, LEVEL_TITLE } from '../../../auto/level/levelCopy';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';

let useAppStore: StoryStore;
let RunSettingsLine: typeof import('./index').RunSettingsLine;

const RUN_ID = brandId<WorkflowRunId>({ value: 'run-center-member-pages' });

const RUN: WorkflowRun = {
  id: RUN_ID,
  workflowId: brandId<WorkflowId>({ value: 'workflow-orchestrated' }),
  ordinal: 0,
  currentStep: 0,
  autoRun: false,
  triggerMode: 'immediate',
  executionMode: 'dynamic',
  spendLimitUsd: 5,
  rulesSnapshot: { ...DEFAULT_WORKFLOW_RULES, autonomy: 1 },
};

type RecordParams = {
  readonly id: string;
  readonly run: ProviderRunId;
  readonly usd: number;
};

const SESSION: Session = aSession({ goal: 'Center every member page', workflowRuns: [RUN] });

const PROVIDERS = JSON.parse(
  JSON.stringify(
    ['anthropic', 'codex'].map((id) => ({
      id,
      binary: id,
      label: id,
      error: null,
      docsUrl: '',
      version: '1.0.0',
      identity: null,
      connection: 'connected',
      capabilities: { models: [], efforts: [], features: [] },
    })),
  ),
);

beforeAll(async () => {
  useAppStore = await importStore();
  ({ RunSettingsLine } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [SESSION],
    providers: PROVIDERS,
  });
});

afterEach(cleanup);

const runNow = (): WorkflowRun => useAppStore.getState().sessions[0]?.workflowRuns[0] ?? RUN;

const show = () => render(<RunSettingsLine session={SESSION} run={runNow()} isOpen />);

const chip = (label: string) =>
  within(screen.getByRole('group', { name: 'Run settings' })).getByRole('button', {
    name: new RegExp(`^${label}:`),
  });

const levelChip = () =>
  within(screen.getByRole('group', { name: 'Run settings' })).getByRole('button', {
    name: new RegExp(`^${LEVEL_TITLE} level`),
  });

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

describe('the run settings line', () => {
  it('opens one popover per chip that holds only its own setting and where it comes from', () => {
    show();

    fireEvent.click(chip('Limit'));
    const popover = screen.getByRole('dialog', { name: 'Limit' });
    expect(popover.textContent).toContain('This run $5.00');
    expect(popover.textContent).toContain('comes first');
    expect(popover.textContent).not.toContain(LEVEL_TITLE);
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('counts the whole session against the session cap, with the run spend in the popover', () => {
    const runId = brandId<ProviderRunId>({ value: 'provider-run-this-run' });
    const earlierId = brandId<ProviderRunId>({ value: 'provider-run-earlier' });
    const record = ({ id, run, usd }: RecordParams): TelemetryRecord => ({
      id: brandId<TelemetryRecordId>({ value: id }),
      runId: run,
      sessionId: SESSION.id,
      kind: 'turn',
      provider: 'anthropic',
      model: 'opus',
      inputTokens: 1,
      outputTokens: 1,
      estimatedCostUsd: usd,
      recordedAt: brandId<IsoDateTime>({ value: '2026-10-23T09:00:00.000Z' }),
    });
    useAppStore.setState({
      sessionBudgets: {
        [SESSION.id]: { sessionId: SESSION.id, softCapUsd: 20, onExceed: 'pause', warnRatio: 0.8 },
      },
      sessionPhaseRuns: {
        [SESSION.id]: [
          anAgent({
            id: brandId<AgentId>({ value: 'agent-this-run' }),
            workflowRunId: RUN_ID,
            runId,
          }),
        ],
      },
      sessionTelemetry: {
        [SESSION.id]: [
          record({ id: 'telemetry-earlier', run: earlierId, usd: 15 }),
          record({ id: 'telemetry-this-run', run: runId, usd: 2 }),
        ],
      },
    });
    const noLimit = withoutKeys(RUN, ['spendLimitUsd']);
    render(<RunSettingsLine session={SESSION} run={noLimit} isOpen />);

    const trigger = chip('Limit');
    expect(trigger.getAttribute('aria-label')).toContain('$20.00');
    fireEvent.click(trigger);
    const popover = screen.getByRole('dialog', { name: 'Limit' });
    expect(popover.textContent).toContain('$2.00 of it this run');
  });

  it('applies a new level on click, for the run it names', async () => {
    const setWorkflowRunAutonomy = vi.fn(async () => undefined);
    useAppStore.setState({ setWorkflowRunAutonomy });
    show();

    fireEvent.click(levelChip());
    const popover = screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` });
    await act(async () => {
      fireEvent.click(within(popover).getByText(LEVEL_COPY[3].name));
    });

    expect(setWorkflowRunAutonomy).toHaveBeenCalledWith(SESSION.id, RUN_ID, 3);
  });

  it('keeps the old level and reports why when the write fails', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({
      reportError,
      setWorkflowRunAutonomy: vi.fn(async () => {
        throw new Error('database is locked');
      }),
    });
    show();
    const before = levelChip().getAttribute('aria-label');

    fireEvent.click(levelChip());
    const popover = screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` });
    await act(async () => {
      fireEvent.click(within(popover).getByText(LEVEL_COPY[3].name));
    });

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: LEVEL_PICK_FAILED, sessionId: SESSION.id }),
    );
    expect(levelChip().getAttribute('aria-label')).toBe(before);
  });

  it('applies the limit on Enter', async () => {
    const setWorkflowRunSpendLimit = vi.fn(async () => undefined);
    useAppStore.setState({ setWorkflowRunSpendLimit });
    show();

    fireEvent.click(chip('Limit'));
    const popover = screen.getByRole('dialog', { name: 'Limit' });
    fireEvent.change(within(popover).getByLabelText('Limit in dollars'), {
      target: { value: '7' },
    });
    await act(async () => {
      fireEvent.submit(within(popover).getByRole('form', { name: 'Limit for this run' }));
    });

    expect(setWorkflowRunSpendLimit).toHaveBeenCalledWith(SESSION.id, RUN_ID, 7, 'pause');
  });

  it('applies a limit with cents when the person types it and presses Enter', async () => {
    const setWorkflowRunSpendLimit = vi.fn(async () => undefined);
    useAppStore.setState({ setWorkflowRunSpendLimit });
    const user = userEvent.setup();
    show();

    await user.click(chip('Limit'));
    const field = within(screen.getByRole('dialog', { name: 'Limit' })).getByLabelText(
      'Limit in dollars',
    );
    await user.clear(field);
    await user.type(field, '2.50{Enter}');

    expect(setWorkflowRunSpendLimit).toHaveBeenCalledWith(SESSION.id, RUN_ID, 2.5, 'pause');
  });

  it('turns a provider off live and Undo puts the pool back', async () => {
    const pools: Array<unknown> = [];
    useAppStore.setState({
      setWorkflowRunProviderPool: vi.fn(async ({ pool }) => {
        pools.push(pool);
        useAppStore.setState((state) => ({
          sessions: state.sessions.map((session) => ({
            ...session,
            workflowRuns: session.workflowRuns.map((run) =>
              pool === null ? { ...run, providerPool: undefined } : { ...run, providerPool: pool },
            ),
          })),
        }));
        return 'applied' as const;
      }),
    });
    show();

    fireEvent.click(chip('Models'));
    const popover = screen.getByRole('dialog', { name: 'Models' });
    await act(async () => {
      fireEvent.click(within(popover).getByRole('switch', { name: 'Codex' }));
    });
    await settle();

    expect(pools).toEqual([['anthropic']]);
    expect(useAppStore.getState().undoStack).toHaveLength(1);

    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    expect(pools).toEqual([['anthropic'], null]);
    expect(runNow().providerPool).toBeUndefined();
  });

  it('ignores a second toggle while the first write is pending, so Undo stays right', async () => {
    const pools: Array<unknown> = [];
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    useAppStore.setState({
      setWorkflowRunProviderPool: vi.fn(async ({ pool }) => {
        pools.push(pool);
        await gate;
        useAppStore.setState((state) => ({
          sessions: state.sessions.map((session) => ({
            ...session,
            workflowRuns: session.workflowRuns.map((run) => ({ ...run, providerPool: pool })),
          })),
        }));
        return 'applied' as const;
      }),
    });
    show();

    fireEvent.click(chip('Models'));
    const popover = screen.getByRole('dialog', { name: 'Models' });
    await act(async () => {
      fireEvent.click(within(popover).getByRole('switch', { name: 'Codex' }));
      fireEvent.click(within(popover).getByRole('switch', { name: 'Claude' }));
    });
    await act(async () => {
      release();
      await gate;
    });
    await settle();

    expect(pools).toEqual([['anthropic']]);
    expect(useAppStore.getState().undoStack).toHaveLength(1);
  });
});
