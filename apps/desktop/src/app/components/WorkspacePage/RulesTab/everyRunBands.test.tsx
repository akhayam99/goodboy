// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  DEFAULT_WORKFLOW_RULES,
  type IsoDateTime,
  type WorkflowRun,
  type WorkflowRules,
  type Workspace,
} from '@goodboy/types';
import type { AutoLevel } from '@goodboy/core/auto';
import { aSession, aWorkflowRun, aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { buildProviderList, type ProviderStatus } from '../../../../features/providers/providers';
import { LEVEL_COPY, LEVEL_TITLE } from '../../../../features/auto/level/levelCopy';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';
import { NAMES } from '../../../../shared/utils/names';
import { GuidanceBand } from '../../../../features/workflows/components/WorkflowRulesPanel/GuidanceBand';
import { LevelBand } from '../../../../features/workflows/components/WorkflowRulesPanel/LevelBand';
import { ReplyLengthBand } from '../../../../features/workflows/components/WorkflowRulesPanel/ReplyLengthBand';
import { SpendBand } from '../../../../features/workflows/components/WorkflowRulesPanel/SpendBand';
import { EveryRunModels } from '../../../../features/workflows/components/EveryRun/EveryRunModels';
import { RunsAdvancedBand } from '../../../../features/settings/components/SettingsStudio/RunsAdvancedBand';
import type { WorkspaceId } from '@goodboy/types';
import { SettingRowFocusContext } from '../../../../features/settings/settingRowFocusContext';

type EveryRunProps = {
  readonly workspaceId: WorkspaceId;
  readonly row?: string | null;
  readonly onShown?: () => void;
};

const noopShown = (): void => undefined;

const EveryRun = ({ workspaceId, row = null, onShown = noopShown }: EveryRunProps) => (
  <SettingRowFocusContext value={{ row, onShown }}>
    <LevelBand workspaceId={workspaceId} />
    <SpendBand workspaceId={workspaceId} />
    <ReplyLengthBand workspaceId={workspaceId} />
    <EveryRunModels workspaceId={workspaceId} />
    <GuidanceBand workspaceId={workspaceId} />
    <RunsAdvancedBand workspaceId={workspaceId} />
  </SettingRowFocusContext>
);

let useAppStore: StoryStore;

const HARBORLINE: Workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const ROUTING_WORDS = /Balanced|In order|most room|Send new steps to/;

const installed = (id: string): ProviderStatus => ({
  id,
  binary: id,
  available: true,
  version: '1.0.0',
  error: null,
});

const signedIn = { state: 'connected', identity: 'mara@harborline.test' } as const;

const connectedProviders = () => ({
  providers: buildProviderList(
    {
      anthropic: installed('claude'),
      cursor: null,
      codex: installed('codex'),
      gemini: null,
      copilot: null,
      opencode: null,
      openrouter: null,
      moonshot: null,
      custom: null,
      acp: null,
    },
    { anthropic: signedIn, codex: signedIn },
  ),
});

type LevelParams = {
  readonly level: AutoLevel;
};

const storeLeadLevel = ({ level }: LevelParams) =>
  useAppStore.setState((state) => ({
    workspaceValues: {
      ...state.workspaceValues,
      [HARBORLINE.id]: { 'auto.level': JSON.stringify({ defaultLevel: level, sessions: {} }) },
    },
  }));

const leadWrites = vi.fn(async ({ level }: LevelParams) => {
  storeLeadLevel({ level });
});

type SeedParams = {
  readonly rules?: Partial<WorkflowRules>;
};

const seed = ({ rules = {} }: SeedParams) =>
  useAppStore.setState({
    workspaceOverrides: {
      [HARBORLINE.id]: {
        ...EMPTY_OVERRIDES,
        workflowRules: { ...DEFAULT_WORKFLOW_RULES, ...rules },
      },
    },
  });

type RunsParams = {
  readonly runs: ReadonlyArray<WorkflowRun>;
};

const withRuns = ({ runs }: RunsParams) =>
  useAppStore.setState({
    sessions: [aSession({ workspaceId: HARBORLINE.id, workflowRuns: runs })],
  });

const writeCount = (): number =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'patch_workspace_overrides').length;

const savedOverrides = () => useAppStore.getState().workspaceOverrides[HARBORLINE.id];

const renderBoth = () =>
  render(
    <>
      <section aria-label="Every run tab">
        <EveryRun workspaceId={HARBORLINE.id} />
      </section>
      <section aria-label="Every run in another window">
        <EveryRun workspaceId={HARBORLINE.id} />
      </section>
    </>,
  );

type PageParams = {
  readonly name: 'Every run tab' | 'Every run in another window';
};

const page = ({ name }: PageParams) => within(screen.getByRole('region', { name }));

const shownLevel = ({ name }: PageParams) =>
  page({ name })
    .getByRole('button', { name: new RegExp(`^${LEVEL_TITLE} level`) })
    .getAttribute('aria-label');

type PickParams = PageParams & {
  readonly level: AutoLevel;
};

const pickLevel = ({ name, level }: PickParams) => {
  fireEvent.click(
    page({ name }).getByRole('button', { name: new RegExp(`^${LEVEL_TITLE} level`) }),
  );
  const menu = within(screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` }));
  fireEvent.click(menu.getByText(LEVEL_COPY[level].name));
};

const labelOf = ({ level }: LevelParams) =>
  `${LEVEL_TITLE} level ${level}, ${LEVEL_COPY[level].name}`;

const limitInput = ({ name }: PageParams) =>
  page({ name }).getByLabelText<HTMLInputElement>('Limit in dollars');

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  leadWrites.mockClear();
  stubStoryInvoke({ patch_workspace_overrides: null, db_select: () => [] });
  useAppStore.setState({
    workspaces: [HARBORLINE],
    currentWorkspaceId: HARBORLINE.id,
    loadSetting: vi.fn(async (): Promise<string | null> => null),
    loadWorkspaceValue: vi.fn(async (): Promise<string | null> => null),
    changeAutoLevel: leadWrites,
    ...connectedProviders(),
  });
  seed({});
});

afterEach(cleanup);

describe('Every run', () => {
  it('holds the run rules, reply length, Guidance and Advanced, with no role or task models', () => {
    useAppStore.setState({
      workspaceOverrides: {
        [HARBORLINE.id]: {
          ...EMPTY_OVERRIDES,
          roleModels: {
            implementer: { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
          },
        },
      },
    });
    render(<EveryRun workspaceId={HARBORLINE.id} />);

    expect(screen.getAllByRole('region').map((band) => band.getAttribute('aria-label'))).toEqual([
      'New runs',
      NAMES.spendEachRun,
      NAMES.howAgentsAnswer,
      'Guidance',
    ]);
    screen.getByTestId('runs-advanced');
    screen.getByText('Reply length');
    expect(screen.queryByRole('region', { name: 'Runs' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Run models' })).toBeNull();
    expect(screen.queryByText('Implementer')).toBeNull();
    expect(screen.queryByText('Pinned')).toBeNull();
  });

  it('saves the level once and another window shows the same level', async () => {
    seed({});
    storeLeadLevel({ level: 1 });
    renderBoth();

    pickLevel({ name: 'Every run tab', level: 3 });

    await waitFor(() =>
      expect(shownLevel({ name: 'Every run in another window' })).toBe(labelOf({ level: 3 })),
    );
    expect(shownLevel({ name: 'Every run tab' })).toBe(labelOf({ level: 3 }));
    expect(leadWrites).toHaveBeenCalledTimes(1);
    expect(writeCount()).toBe(0);
    expect(savedOverrides()?.workflowRules?.autonomy).toBeUndefined();
  });

  it('shows a level picked in another window on Every run', async () => {
    seed({});
    storeLeadLevel({ level: 1 });
    renderBoth();

    pickLevel({ name: 'Every run in another window', level: 4 });

    await waitFor(() => expect(shownLevel({ name: 'Every run tab' })).toBe(labelOf({ level: 4 })));
  });

  it('saves the limit from Every run and another window reads the same amount', async () => {
    renderBoth();

    const input = limitInput({ name: 'Every run tab' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '20' } });
    fireEvent.submit(
      page({ name: 'Every run tab' }).getByRole('form', { name: 'Limit for new runs' }),
    );

    await waitFor(() =>
      expect(limitInput({ name: 'Every run in another window' }).value).toBe('20'),
    );
    expect(savedOverrides()?.workflowRules?.spendLimitUsd).toBe(20);
  });

  it('gives new workflow runs and the Lead the level saved on Every run', async () => {
    seed({});
    storeLeadLevel({ level: 1 });
    render(
      <section aria-label="Every run tab">
        <EveryRun workspaceId={HARBORLINE.id} />
      </section>,
    );

    pickLevel({ name: 'Every run tab', level: 3 });

    await waitFor(() => expect(leadWrites).toHaveBeenCalledTimes(1));
    expect(savedOverrides()?.workflowRules?.autonomy).toBeUndefined();
    expect(leadWrites).toHaveBeenCalledWith({
      workspaceId: HARBORLINE.id,
      sessionId: null,
      level: 3,
    });
  });

  it('shows Older plan runs only while a plan run that is not discarded exists', () => {
    withRuns({ runs: [aWorkflowRun({ executionMode: 'dynamic' })] });
    render(<EveryRun workspaceId={HARBORLINE.id} />);

    screen.getByText('Models in older plan runs');
    expect(screen.queryByText('Orchestrator')).toBeNull();
  });

  it('hides Older plan runs with only step runs or a discarded plan run', () => {
    withRuns({
      runs: [
        aWorkflowRun({ executionMode: 'static' }),
        aWorkflowRun({
          executionMode: 'dynamic',
          discardedAt: brandId<IsoDateTime>({ value: '2026-11-20T10:00:00.000Z' }),
        }),
      ],
    });
    render(<EveryRun workspaceId={HARBORLINE.id} />);

    expect(screen.queryByText('Orchestrator')).toBeNull();
    expect(screen.queryByText('Models in older plan runs')).toBeNull();
  });

  it('keeps the level and reports why when the Lead write fails', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    seed({});
    storeLeadLevel({ level: 1 });
    leadWrites.mockRejectedValueOnce(new Error('database is locked'));
    renderBoth();

    pickLevel({ name: 'Every run tab', level: 3 });

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: LEVEL_PICK_FAILED, workspaceId: HARBORLINE.id }),
      ),
    );
    expect(shownLevel({ name: 'Every run tab' })).toBe(labelOf({ level: 1 }));
    expect(shownLevel({ name: 'Every run in another window' })).toBe(labelOf({ level: 1 }));
    expect(savedOverrides()?.workflowRules?.autonomy).toBeUndefined();
  });

  it('opens Advanced on a searched Parallel agents row, scrolls to it and hands the row back', async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    const onShown = vi.fn();
    render(<EveryRun workspaceId={HARBORLINE.id} row="parallel-agents" onShown={onShown} />);

    screen.getByRole('switch', { name: 'Parallel agents' });
    expect(scrollIntoView).toHaveBeenCalled();
    await waitFor(() => expect(onShown).toHaveBeenCalled());
  });

  it('names no provider rule of its own', () => {
    withRuns({ runs: [aWorkflowRun({ executionMode: 'dynamic' })] });
    const { container } = render(<EveryRun workspaceId={HARBORLINE.id} />);

    expect(container.textContent).not.toMatch(ROUTING_WORDS);
    expect(screen.queryByText('Provider priority')).toBeNull();
  });
});
