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
  DEFAULT_WORKFLOW_RULES,
  type IsoDateTime,
  type OverrideSettings,
  type ProviderLimits,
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
import { parseAutoLevelSetting } from '../../../../store/runtime/auto/level/parseAutoLevelSetting';
import { buildProviderList, type ProviderStatus } from '../../../providers/providers';
import { LEVEL_COPY, LEVEL_TITLE } from '../../../auto/level/levelCopy';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';
import { WorkflowRulesPanel } from './index';

let useAppStore: StoryStore;

const HARBORLINE: Workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const savedRules = (): ReadonlyArray<WorkflowRules | null | undefined> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === 'patch_workspace_overrides')
    .map(([, args]) => (args as { readonly patch: Partial<OverrideSettings> }).patch.workflowRules);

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
      cursor: installed('cursor-agent'),
      codex: installed('codex'),
      gemini: null,
      copilot: null,
      opencode: null,
      openrouter: null,
      moonshot: null,
      custom: null,
      acp: null,
    },
    { anthropic: signedIn, cursor: signedIn, codex: signedIn },
  ),
});

const claudeAt = ({ used }: { readonly used: number }): ProviderLimits => ({
  providerId: 'anthropic',
  plan: 'max',
  status: 'ok',
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status: 'ok',
      usedFraction: used,
      resetsAt: new Date(Date.now() + 3_600_000).toISOString() as IsoDateTime,
    },
  ],
  observedAt: new Date().toISOString() as IsoDateTime,
});

const panel = () => render(<WorkflowRulesPanel workspaceId={HARBORLINE.id} />);

const levelBand = () => within(screen.getByRole('region', { name: LEVEL_TITLE }));

const spendingBand = () => within(screen.getByRole('region', { name: 'Spending' }));

const levelChip = () =>
  levelBand().getByRole('button', { name: new RegExp(`^${LEVEL_TITLE} level`) });

const shownLevel = () => levelChip().getAttribute('aria-label');

const labelOf = ({ level }: { readonly level: AutoLevel }) =>
  `${LEVEL_TITLE} level ${level}, ${LEVEL_COPY[level].name}`;

const levelMenu = () => within(screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` }));

const pickLevel = ({ level }: { readonly level: AutoLevel }) => {
  fireEvent.click(levelChip());
  fireEvent.click(levelMenu().getByText(LEVEL_COPY[level].name));
};

const leadLevel = (): AutoLevel | null =>
  parseAutoLevelSetting({
    raw: useAppStore.getState().workspaceValues[HARBORLINE.id]?.['auto.level'] ?? null,
  }).defaultLevel;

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

const reportsTo = () => {
  const reportError = vi.fn(async () => undefined);
  useAppStore.setState({ reportError });
  return reportError;
};

const failSaves = () =>
  useAppStore.setState({
    patchWorkspaceOverrides: vi.fn(async (): Promise<void> => {
      throw new Error('disk full');
    }),
  });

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
    workspaceOverrides: {
      [HARBORLINE.id]: {
        ...EMPTY_OVERRIDES,
        providerPool: [
          { id: 'anthropic', state: 'on' },
          { id: 'codex', state: 'on' },
          { id: 'cursor', state: 'backup' },
        ],
      },
    },
  });
});

afterEach(cleanup);

const withPool = (providerPool: NonNullable<OverrideSettings['providerPool']>) =>
  useAppStore.setState((state) => ({
    workspaceOverrides: {
      [HARBORLINE.id]: {
        ...(state.workspaceOverrides[HARBORLINE.id] ?? EMPTY_OVERRIDES),
        providerPool,
      },
    },
  }));

const withRules = (rules: Partial<WorkflowRules>) =>
  useAppStore.setState((state) => ({
    workspaceOverrides: {
      [HARBORLINE.id]: {
        ...EMPTY_OVERRIDES,
        providerPool: state.workspaceOverrides[HARBORLINE.id]?.providerPool ?? null,
        workflowRules: { ...DEFAULT_WORKFLOW_RULES, ...rules },
      },
    },
  }));

describe('WorkflowRulesPanel', () => {
  it('starts on the defaults with one row per setting and the guidance field', () => {
    panel();

    expect(screen.getByRole('heading', { level: 2, name: LEVEL_TITLE })).toBeDefined();
    expect(shownLevel()).toBe(labelOf({ level: 3 }));
    expect(spendingBand().getByLabelText<HTMLInputElement>('Limit in dollars').value).toBe('5');
    expect(screen.queryAllByRole('button', { name: /^(Asks you|Limit|Models):/ })).toEqual([]);
    expect(screen.getByRole('textbox', { name: 'Guidance' })).toBeDefined();
  });

  it('lists the five levels with the help of the picked one, with no Save', () => {
    panel();

    fireEvent.click(levelChip());

    for (const level of [1, 2, 3, 4, 5] as const) {
      levelMenu().getByText(LEVEL_COPY[level].name);
    }
    levelMenu().getByText(LEVEL_COPY[3].help);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('asks one question per band, then the bands it gets, Guidance and Advanced last', () => {
    render(
      <WorkflowRulesPanel workspaceId={HARBORLINE.id} advanced={<section aria-label="Advanced" />}>
        <section aria-label="Agents" />
      </WorkflowRulesPanel>,
    );

    expect(screen.queryByText('Start as')).toBeNull();
    expect(screen.getAllByRole('region').map((band) => band.getAttribute('aria-label'))).toEqual([
      LEVEL_TITLE,
      'Spending',
      'Agents',
      'Guidance',
      'Advanced',
    ]);
  });

  it('has no Models row and no button that opens another Settings page', () => {
    panel();

    expect(screen.queryByText('Models')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open Models' })).toBeNull();
    expect(screen.queryByTestId('rules-policy-summary')).toBeNull();
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
  });

  it('says when workflows and the Lead hold different levels, until you pick', () => {
    withRules({ autonomy: 1 });
    storeLeadLevel({ level: 3 });
    panel();

    expect(
      levelBand().getByText(
        `Workflows: 1 ${LEVEL_COPY[1].name} · Lead: 3 ${LEVEL_COPY[3].name}. Pick one.`,
      ),
    ).toBeDefined();
    expect(savedRules()).toEqual([]);
    expect(leadWrites).not.toHaveBeenCalled();
  });

  it('shows one level when both hold the same one', () => {
    withRules({ autonomy: 4 });
    storeLeadLevel({ level: 4 });
    panel();

    expect(shownLevel()).toBe(labelOf({ level: 4 }));
    expect(levelBand().getByText(new RegExp(LEVEL_COPY[4].help))).toBeDefined();
  });

  it('writes workflows and the Lead together, for this workspace, from one pick', async () => {
    withRules({ autonomy: 1 });
    storeLeadLevel({ level: 3 });
    panel();

    pickLevel({ level: 2 });

    await waitFor(() => expect(shownLevel()).toBe(labelOf({ level: 2 })));
    expect(savedRules().map((rules) => rules?.autonomy)).toEqual([2]);
    expect(leadWrites).toHaveBeenCalledWith({
      workspaceId: HARBORLINE.id,
      sessionId: null,
      level: 2,
    });
    expect(leadLevel()).toBe(2);
  });

  it('keeps both old values and reports why when the first save fails', async () => {
    const reportError = reportsTo();
    withRules({ autonomy: 1 });
    storeLeadLevel({ level: 1 });
    failSaves();
    panel();

    pickLevel({ level: 3 });

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: LEVEL_PICK_FAILED, error: new Error('disk full') }),
      ),
    );
    expect(shownLevel()).toBe(labelOf({ level: 1 }));
    expect(leadWrites).not.toHaveBeenCalled();
    expect(leadLevel()).toBe(1);
  });

  it('puts the workflow level back when the Lead level fails to save', async () => {
    withRules({ autonomy: 1 });
    storeLeadLevel({ level: 1 });
    leadWrites.mockRejectedValueOnce(new Error('database is locked'));
    const reportError = reportsTo();
    panel();

    pickLevel({ level: 4 });

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: LEVEL_PICK_FAILED }),
      ),
    );
    expect(savedRules().map((rules) => rules?.autonomy)).toEqual([4, 1]);
    expect(useAppStore.getState().workspaceOverrides[HARBORLINE.id]?.workflowRules?.autonomy).toBe(
      1,
    );
    expect(leadLevel()).toBe(1);
    expect(shownLevel()).toBe(labelOf({ level: 1 }));
  });

  it('keeps the old level shown while saving and ignores a second pick until it lands', async () => {
    withRules({ autonomy: 1 });
    storeLeadLevel({ level: 1 });
    let land: () => void = () => undefined;
    leadWrites.mockImplementationOnce(
      ({ level }) =>
        new Promise<void>((resolve) => {
          land = () => {
            storeLeadLevel({ level });
            resolve();
          };
        }),
    );
    panel();

    pickLevel({ level: 3 });
    await waitFor(() => expect(leadWrites).toHaveBeenCalledTimes(1));
    expect(shownLevel()).toBe(labelOf({ level: 1 }));
    pickLevel({ level: 5 });
    land();

    await waitFor(() => expect(shownLevel()).toBe(labelOf({ level: 3 })));
    expect(leadWrites).toHaveBeenCalledTimes(1);
    expect(savedRules().map((rules) => rules?.autonomy)).toEqual([3]);
  });

  it('reaches new runs only: a run already going keeps its own copy', async () => {
    const run = aWorkflowRun({
      rulesSnapshot: { ...DEFAULT_WORKFLOW_RULES, autonomy: 1, spendLimitUsd: 5 },
    });
    useAppStore.setState({
      sessions: [aSession({ workspaceId: HARBORLINE.id, workflowRuns: [run] })],
    });
    panel();

    pickLevel({ level: 4 });

    await waitFor(() => expect(savedRules().map((rules) => rules?.autonomy)).toEqual([4]));
    expect(useAppStore.getState().sessions[0]?.workflowRuns[0]?.rulesSnapshot).toMatchObject({
      autonomy: 1,
      spendLimitUsd: 5,
    });
  });

  it('applies the spend limit on Enter and the behaviour at the limit on click', async () => {
    panel();

    const amount = spendingBand().getByLabelText('Limit in dollars');
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: '40' } });
    fireEvent.submit(spendingBand().getByRole('form', { name: 'Limit for new runs' }));
    await waitFor(() => expect(savedRules().at(-1)).toMatchObject({ spendLimitUsd: 40 }));
    fireEvent.click(
      within(spendingBand().getByRole('tablist', { name: 'At the limit' })).getByRole('tab', {
        name: 'Warn only',
      }),
    );

    await waitFor(() =>
      expect(savedRules().at(-1)).toMatchObject({ spendLimitUsd: 40, spendLimitMode: 'notify' }),
    );
  });

  it('keeps the old spend limit and says why under the row when the save fails', async () => {
    withRules({ spendLimitUsd: 20 });
    failSaves();
    panel();

    const amount = spendingBand().getByLabelText<HTMLInputElement>('Limit in dollars');
    expect(amount.value).toBe('20');
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: '40' } });
    fireEvent.submit(spendingBand().getByRole('form', { name: 'Limit for new runs' }));

    expect((await spendingBand().findByRole('alert')).textContent).toContain('disk full');
    expect(
      useAppStore.getState().workspaceOverrides[HARBORLINE.id]?.workflowRules?.spendLimitUsd,
    ).toBe(20);
  });

  it('writes guidance in one field, with no Write or Preview tabs', () => {
    panel();

    const guidance = within(screen.getByRole('region', { name: 'Guidance' }));
    expect(guidance.queryByRole('tab', { name: 'Preview' })).toBeNull();
    expect(guidance.queryByRole('tab', { name: 'Write' })).toBeNull();
    expect(guidance.getByRole('textbox', { name: 'Guidance' }).getAttribute('placeholder')).toBe(
      'One rule per line. Every new run reads these first.',
    );
    guidance.getByRole('button', { name: 'Polish guidance' });
  });

  it('saves guidance, polishes it into one rule per line and undoes the polish', async () => {
    const polished = '- Group the commits by concern at the end.\n- Open the PR as a draft.';
    stubStoryInvoke({
      patch_workspace_overrides: null,
      db_select: () => [],
      summarize_session: {
        stdout: JSON.stringify({ result: `<<guidance>>\n${polished}\n<</guidance>>` }),
        stderr: '',
        exitCode: 0,
      },
    });
    panel();
    const field = screen.getByRole('textbox', { name: 'Guidance' });

    fireEvent.change(field, { target: { value: 'cluster commits at the end. open PR as draft' } });
    fireEvent.blur(field);
    await waitFor(() =>
      expect(savedRules().at(-1)?.standingGuidance).toBe(
        'cluster commits at the end. open PR as draft',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Polish guidance' }));

    await waitFor(() => expect(savedRules().at(-1)?.standingGuidance).toBe(polished));
    expect(screen.getByText('Implementer, Docs').parentElement?.textContent).toBe(
      'Goes to the planning agent and to Implementer, Docs',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo guidance change' }));
    await waitFor(() =>
      expect(savedRules().at(-1)?.standingGuidance).toBe(
        'cluster commits at the end. open PR as draft',
      ),
    );
  });

  it('shows no routing line while guidance is empty', () => {
    panel();

    expect(screen.queryByText(/Goes to the planning agent/)).toBeNull();
    expect(screen.queryByText(/Nothing to send yet/)).toBeNull();
  });

  it('adds the tester to the roles only when you pick it', async () => {
    withRules({ standingGuidance: '- Open the PR as a draft.' });
    panel();

    const guidance = screen.getByRole('region', { name: 'Guidance' });
    expect(within(guidance).queryByRole('button', { name: 'About you' })).toBeNull();
    fireEvent.click(within(guidance).getByRole('button', { name: 'Edit', expanded: false }));
    expect(within(guidance).getByRole('button', { name: 'About you' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Tester' }));

    await waitFor(() =>
      expect(savedRules().at(-1)?.guidanceRoles).toEqual(['implementer', 'docs', 'tester']),
    );
  });
});
