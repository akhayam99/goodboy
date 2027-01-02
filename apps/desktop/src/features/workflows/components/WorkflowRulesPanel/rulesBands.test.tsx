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
  type OverrideSettings,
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
import { NAMES } from '../../../../shared/utils/names';
import { LEVEL_SETTING_COPY } from '../../levelSettingCopy';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';
import type { WorkspaceId } from '@goodboy/types';
import { InstructionsBand } from './InstructionsBand';
import { AskingBand } from './AskingBand';
import { SpendBand } from './SpendBand';

type PanelProps = {
  readonly workspaceId: WorkspaceId;
};

const WorkflowRulesPanel = ({ workspaceId }: PanelProps) => (
  <>
    <AskingBand workspaceId={workspaceId} />
    <SpendBand workspaceId={workspaceId} />
    <InstructionsBand workspaceId={workspaceId} />
  </>
);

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
  version: id === 'claude' ? '2.1.400' : '1.0.0',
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

const panel = () => render(<WorkflowRulesPanel workspaceId={HARBORLINE.id} />);

const levelBand = () => within(screen.getByRole('region', { name: LEVEL_SETTING_COPY.band }));

const spendingBand = () => within(screen.getByRole('region', { name: NAMES.spendCaps }));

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

describe('the rules bands', () => {
  it('starts on the defaults with one row per setting and the guidance field', () => {
    panel();

    expect(screen.getByRole('heading', { level: 2, name: LEVEL_SETTING_COPY.band })).toBeDefined();
    expect(shownLevel()).toBe(labelOf({ level: 3 }));
    expect(spendingBand().getByLabelText<HTMLInputElement>('Limit in dollars').value).toBe('5');
    expect(screen.queryAllByRole('button', { name: /^(Asks you|Limit|Models):/ })).toEqual([]);
    expect(screen.getByRole('textbox', { name: 'Instructions' })).toBeDefined();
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

  it('shows the Lead level, and the help, with no second level to reconcile', () => {
    storeLeadLevel({ level: 4 });
    panel();

    expect(shownLevel()).toBe(labelOf({ level: 4 }));
    levelBand().getByText(LEVEL_COPY[4].help);
  });

  it('writes one level, for this workspace, from one pick, and no workflow copy', async () => {
    storeLeadLevel({ level: 3 });
    panel();

    pickLevel({ level: 2 });

    await waitFor(() => expect(shownLevel()).toBe(labelOf({ level: 2 })));
    expect(savedRules()).toEqual([]);
    expect(leadWrites).toHaveBeenCalledTimes(1);
    expect(leadWrites).toHaveBeenCalledWith({
      workspaceId: HARBORLINE.id,
      sessionId: null,
      level: 2,
    });
    expect(leadLevel()).toBe(2);
  });

  it('keeps the old level and reports why when the save fails', async () => {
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
    expect(savedRules()).toEqual([]);
    expect(leadLevel()).toBe(1);
    expect(shownLevel()).toBe(labelOf({ level: 1 }));
  });

  it('keeps the old level shown while saving and ignores a second pick until it lands', async () => {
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

    await waitFor(() => expect(leadWrites).toHaveBeenCalledTimes(1));
    expect(useAppStore.getState().sessions[0]?.workflowRuns[0]?.rulesSnapshot).toMatchObject({
      autonomy: 1,
      spendLimitUsd: 5,
    });
  });

  it('applies the spend limit on Enter and offers no choice a run ignores', async () => {
    panel();

    const amount = spendingBand().getByLabelText('Limit in dollars');
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: '40' } });
    fireEvent.submit(spendingBand().getByRole('form', { name: 'Limit for new runs' }));
    await waitFor(() => expect(savedRules().at(-1)).toMatchObject({ spendLimitUsd: 40 }));
    expect(screen.queryByText('Warn only')).toBeNull();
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
    const field = screen.getByRole('textbox', { name: 'Instructions' });

    fireEvent.change(field, { target: { value: 'cluster commits at the end. open PR as draft' } });
    fireEvent.blur(field);
    await waitFor(() =>
      expect(savedRules().at(-1)?.standingGuidance).toBe(
        'cluster commits at the end. open PR as draft',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Polish the instructions' }));

    await waitFor(() => expect(savedRules().at(-1)?.standingGuidance).toBe(polished));
    fireEvent.click(screen.getByRole('button', { name: 'Undo the rewrite' }));
    await waitFor(() =>
      expect(savedRules().at(-1)?.standingGuidance).toBe(
        'cluster commits at the end. open PR as draft',
      ),
    );
  });

  it('shows one text from the two old ones, and the first save joins them for good', async () => {
    withRules({ standingGuidance: 'Use pnpm.' });
    const updateWorkspaceProfile = vi.fn(async () => HARBORLINE);
    useAppStore.setState({
      updateWorkspaceProfile,
      workspaces: [
        {
          ...HARBORLINE,
          profile: { roles: [], aboutWork: null, workingRules: 'Ask first.', explainMore: [] },
        },
      ],
    });
    panel();

    const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Instructions' });
    expect(field.value).toBe('Use pnpm.\n\nAsk first.');
    fireEvent.change(field, { target: { value: 'Use pnpm.\nAsk first.\nKeep it small.' } });
    fireEvent.blur(field);

    await waitFor(() =>
      expect(updateWorkspaceProfile).toHaveBeenCalledWith({
        workspaceId: HARBORLINE.id,
        profile: { roles: [], aboutWork: null, workingRules: null, explainMore: [] },
      }),
    );
    expect(savedRules().at(-1)?.standingGuidance).toBe('Use pnpm.\nAsk first.\nKeep it small.');
  });

  it('keeps both old texts when the second write fails', async () => {
    withRules({ standingGuidance: 'Use pnpm.' });
    const reportError = reportsTo();
    useAppStore.setState({
      updateWorkspaceProfile: vi.fn(async () => {
        throw new Error('disk full');
      }),
      workspaces: [
        {
          ...HARBORLINE,
          profile: { roles: [], aboutWork: null, workingRules: 'Ask first.', explainMore: [] },
        },
      ],
    });
    panel();

    const field = screen.getByRole('textbox', { name: 'Instructions' });
    fireEvent.change(field, { target: { value: 'Something else.' } });
    fireEvent.blur(field);

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't save the instructions" }),
      ),
    );
    expect(savedRules().at(-1)?.standingGuidance).toBe('Use pnpm.');
  });
});
