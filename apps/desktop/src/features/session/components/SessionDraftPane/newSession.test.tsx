// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { AutoLevel } from '@goodboy/core/auto';
import { DEFAULT_WORKFLOW_RULES } from '@goodboy/types';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import type { AgentId, IsoDateTime, Session, StepId, Workflow, WorkflowId } from '@goodboy/types';
import { brandedId } from '../../../history/testing/brandedId';
import type { ProviderDisplayInfo } from '../../../providers/providers';
import type { IssueCandidate } from '../../../integrations/fetchIssueCandidates';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { AppStore } from '../../../../store/store';
import { ToastProvider } from '../../../../shared/components/Toast';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import {
  WORKSPACE_ID,
  seedBoardScene,
} from '../../../../app/components/MockScene/scenes/BoardScene';
import { LEVEL_COPY, LEVEL_TITLE } from '../../../auto/level/levelCopy';
import {
  hasWorkflowControl,
  openWorkflowControlOf,
  removeWorkflowOf,
  takeWorkflowOf,
  workflowControlOf,
} from '../../../../__tests__/helpers/startWorkflowOf';
import { SessionDraftPane } from '.';

let useAppStore: StoryStore;
let cameFrom: Session;

const STAMP = brandedId<IsoDateTime>({ value: '2026-10-14T09:00:00.000Z' });
const WORKSPACE_GUIDANCE = 'Keep every change inside payments-api.';
const RUN_GUIDANCE = 'Skip the ledger-core migration.';
const GOAL = 'Stop retried webhooks posting a second credit in payments-api';
const FITTING_GOAL = 'Scout the retry path in payments-api, then build the fix';
const PRESET_ID = brandedId<WorkflowId>({ value: 'wf-new-session-preset' });

const PRESET: Workflow = {
  id: PRESET_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Scout, plan, build',
  description: 'Read the code, plan the change, then build it.',
  steps: [
    {
      id: brandedId<StepId>({ value: 'step-new-session-scout' }),
      workflowId: PRESET_ID,
      ordinal: 0,
      name: 'Scout the retry path',
      role: 'scout',
      effort: 'medium',
      promptPrefix: '',
      verbosity: 'normal',
    },
  ],
  isPreset: true,
  origin: 'custom',
  createdAt: STAMP,
  updatedAt: STAMP,
};

const save = vi.fn<AppStore['savePhaseTemplate']>();
const createSession = vi.fn<AppStore['createSession']>();
const spawnAgent = vi.fn<AppStore['spawnAgent']>();
const setToolMode = vi.fn<AppStore['setSessionPermissionMode']>();

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedBoardScene();
  const first = useAppStore.getState().sessions[0];
  if (first === undefined) {
    throw new Error('the board seed has no session');
  }
  cameFrom = first;
  save.mockReset();
  save.mockImplementation(async (args): Promise<Workflow> => ({
    id: args.id ?? brandedId<WorkflowId>({ value: 'wf-saved' }),
    workspaceId: WORKSPACE_ID,
    name: args.name,
    description: '',
    steps: [],
    createdAt: STAMP,
    updatedAt: STAMP,
  }));
  createSession.mockReset();
  createSession.mockImplementation(async () => ({ session: cameFrom }));
  spawnAgent.mockReset();
  spawnAgent.mockResolvedValue(brandedId<AgentId>({ value: 'agent-1' }));
  setToolMode.mockReset();
  setToolMode.mockResolvedValue(undefined);
  useAppStore.setState({
    phaseTemplates: { [WORKSPACE_ID]: [PRESET] },
    savePhaseTemplate: save,
    createSession,
    spawnAgent,
    setSessionPermissionMode: setToolMode,
    ensureSessionSlots: async () => [],
  });
});

const LEVEL_CHIP = new RegExp(`^${LEVEL_TITLE} level`);

type LevelParams = {
  readonly level: AutoLevel;
};

const pickLevel = async ({ level }: LevelParams): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name: LEVEL_CHIP }));
  await settle();
  const menu = within(screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` }));
  fireEvent.click(menu.getByText(LEVEL_COPY[level].name));
  await settle();
};

const levelChipOf = ({ level }: LevelParams): HTMLElement =>
  screen.getByRole('button', { name: `${LEVEL_TITLE} level ${level}, ${LEVEL_COPY[level].name}` });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const settle = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
};

const footerOf = (): HTMLElement => {
  const footer = document.querySelector<HTMLElement>('[data-composer-footer]');
  if (footer === null) {
    throw new Error('Expected the composer footer');
  }
  return footer;
};

const openPage = async (): Promise<void> => {
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: cameFrom.id }) });
  useAppStore.getState().openSessionDraft();
  render(
    <ToastProvider>
      <SessionDraftPane workspaceId={WORKSPACE_ID} />
    </ToastProvider>,
  );
  await settle();
};

const textBox = (name: string): HTMLTextAreaElement => {
  const element = screen.getByRole('textbox', { name });
  if (!(element instanceof HTMLTextAreaElement)) {
    throw new Error('Expected a text area');
  }
  return element;
};

const startButton = (): HTMLButtonElement => {
  const element = screen.getByRole('button', { name: 'Start' });
  if (!(element instanceof HTMLButtonElement)) {
    throw new Error('Expected a button');
  }
  return element;
};

type ConnectParams = {
  readonly id: ProviderDisplayInfo['id'];
};

const providerOf = ({ id }: ConnectParams): ProviderDisplayInfo => ({
  id,
  label: id,
  error: null,
  docsUrl: 'https://example.com/docs',
  binary: id,
  capabilities: { models: [] },
  connection: 'connected',
  version: null,
  identity: null,
});

const noSetting: AppStore['loadSetting'] = async () => null;
const noWorkspaceValue: AppStore['loadWorkspaceValue'] = async () => null;

const startThenRun: AppStore['startSessionFromDraft'] = async ({ start }) => {
  if (start.kind === 'workflow-run') {
    await start.run(cameFrom);
  }
  if (start.kind === 'task' && start.then?.kind === 'workflow-run') {
    await start.then.run(cameFrom);
  }
  return cameFrom;
};

const TASK: IssueCandidate = {
  provider: 'linear',
  externalId: 'nw-88',
  identifier: 'NW-88',
  title: 'Retried webhooks post a second credit',
  url: 'https://linear.app/northwind/issue/NW-88',
  goal: 'Stop retried webhooks posting a second credit in payments-api',
  body: '',
  branchSlug: 'retried-webhooks-post-a-second-credit',
};

const typeGoal = (text: string): void => {
  fireEvent.change(textBox('Goal'), { target: { value: text } });
};

type ChooseParams = {
  readonly box: string;
  readonly option: RegExp;
};

const chooseOption = async ({ box, option }: ChooseParams): Promise<void> => {
  fireEvent.click(screen.getByRole('combobox', { name: box }));
  await settle();
  fireEvent.click(screen.getByRole('option', { name: option }));
  await settle();
};

const renderPage = async (): Promise<void> => {
  render(
    <ToastProvider>
      <SessionDraftPane workspaceId={WORKSPACE_ID} />
    </ToastProvider>,
  );
  await settle();
};

type KindParams = {
  readonly name: RegExp;
};

const WORKFLOW_NAME = 'Scout, plan, build';

const offerOf = (): HTMLElement | null =>
  screen.queryByRole('group', { name: 'Workflow suggestion' });

const pressEscapeAtFirstPaintOfOffer = (): Promise<void> =>
  new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      if (offerOf() !== null) {
        observer.disconnect();
        fireEvent.keyDown(textBox('Goal'), { key: 'Escape' });
        resolve();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });

const isAuto = (): boolean => workflowControlOf({ name: WORKFLOW_NAME }) === null;

const pickKind = async ({ name }: KindParams): Promise<void> => {
  if (name.source === '^Preset') {
    takeWorkflowOf({ name: WORKFLOW_NAME });
    await settle();
    return;
  }
  if (!isAuto()) {
    removeWorkflowOf({ name: WORKFLOW_NAME });
    await settle();
  }
};

const isPicked = ({ name }: KindParams): boolean => isAuto() === (name.source === '^Lead');

describe('New session page', () => {
  it('opens on the task first, with Tasks and Projects in the one footer of the box', async () => {
    await openPage();

    const task = within(screen.getByRole('region', { name: 'Goal' }));
    expect(textBox('Goal').placeholder).toBe('Describe the goal, or pick one from Tasks');
    task.getByRole('combobox', { name: 'Pick from Tasks' });
    task.getByRole('combobox', { name: 'Projects' });
    const settings = within(footerOf());
    expect(settings.getByRole('combobox', { name: 'Projects' }).textContent).toContain(
      'Auto picks',
    );
    expect(screen.queryByRole('region', { name: 'Folders' })).toBeNull();
    expect(startButton().textContent).toBe('Start');
    expect(startButton().disabled).toBe(true);
    expect(screen.queryByText('Write the goal first.')).toBeNull();
  });

  it('draws one box with the settings and Start in its footer, and no summary line', async () => {
    await openPage();

    const footer = within(footerOf());
    footer.getByRole('button', { name: 'Start' });
    footer.getByRole('button', { name: LEVEL_CHIP });
    footer.getByRole('button', { name: /^Limit: / });
    footer.getByRole('button', { name: /^Model: / });
    expect(footer.queryByRole('button', { name: /^Replies/ })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Run settings' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
    expect(document.querySelector('[data-start-settings-line]')).toBeNull();
    expect(screen.queryByText(/~ workflows/)).toBeNull();
  });

  it('has no Plan row, no Role field and no workflow control until a workflow is taken', async () => {
    await openPage();

    expect(screen.queryByRole('tablist', { name: 'Plan' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Role' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Workflow' })).toBeNull();
    expect(screen.queryByText('One agent')).toBeNull();
    expect(isAuto()).toBe(true);
    expect(screen.queryByRole('button', { name: /^How: / })).toBeNull();
  });

  it('keeps the button reading Start whatever the kind', async () => {
    await openPage();

    expect(startButton().textContent).toBe('Start');
    await pickKind({ name: /^Preset/ });
    expect(startButton().textContent).toBe('Start');
    await pickKind({ name: /^Lead/ });
    expect(startButton().textContent).toBe('Start');
    expect(isPicked({ name: /^Lead/ })).toBe(true);
  });

  it('says what the picked workflow does, and gives the plan back to the Lead', async () => {
    await openPage();

    await pickKind({ name: /^Preset/ });

    expect(isPicked({ name: /^Preset/ })).toBe(true);
    expect(hasWorkflowControl()).toBe(true);
    openWorkflowControlOf({ name: WORKFLOW_NAME });
    screen.getByRole('checkbox', { name: 'Keep its steps as written' });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await pickKind({ name: /^Preset/ });
    expect(isPicked({ name: /^Preset/ })).toBe(true);
    await pickKind({ name: /^Lead/ });
    expect(isPicked({ name: /^Preset/ })).toBe(false);
  });

  it('keeps the goal and the values that still apply when you switch kind', async () => {
    await openPage();
    await pickKind({ name: /^Preset/ });
    await pickLevel({ level: 4 });
    useAppStore.getState().patchSessionDraft({
      workspaceId: WORKSPACE_ID,
      patch: { workflowGoal: GOAL },
    });

    await pickKind({ name: /^Lead/ });
    await pickKind({ name: /^Preset/ });

    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.workflowGoal).toBe(GOAL);
    expect(textBox('Goal').value).toBe(GOAL);
    levelChipOf({ level: 4 });
  });

  it('keeps the Limit chip when the goal names a role with an at sign', async () => {
    await openPage();

    screen.getByRole('button', { name: /^Limit: \$5\.00 · default$/ });

    typeGoal('@Scout list every page that uses the old layout');
    await settle();

    screen.getByRole('button', { name: /^Limit: / });
    screen.getByRole('button', { name: LEVEL_CHIP });
  });

  it('pins folders from Where, and clearing them gives the choice back to Auto', async () => {
    await openPage();

    await chooseOption({ box: 'Projects', option: /payments-api/ });
    const where = screen.getByRole('combobox', { name: 'Projects' });
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.projectIds).toHaveLength(1);
    expect(where.textContent).not.toContain('Auto picks');

    act(() =>
      useAppStore.getState().patchSessionDraft({
        workspaceId: WORKSPACE_ID,
        patch: { projectIds: [] },
      }),
    );
    await settle();
    expect(screen.getByRole('combobox', { name: 'Projects' }).textContent).toContain('Auto picks');
  });

  it('opens on the Lead on Auto, whatever kind was started last in this workspace', async () => {
    const loadSetting: AppStore['loadSetting'] = async (key) =>
      key === `newSession.lastStart.${WORKSPACE_ID}` ? 'agent' : null;
    useAppStore.setState({ loadSetting });

    await openPage();

    expect(isPicked({ name: /^Lead/ })).toBe(true);
    expect(isAuto()).toBe(true);
  });

  it('starts a Lead with the goal after an old agent start was saved for the workspace', async () => {
    const loadSetting: AppStore['loadSetting'] = async (key) =>
      key === `newSession.lastStart.${WORKSPACE_ID}` ? 'agent' : null;
    useAppStore.setState({ startSessionFromDraft: startThenRun, loadSetting });
    await openPage();

    typeGoal(GOAL);
    fireEvent.click(startButton());

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent).toHaveBeenCalledWith(
      cameFrom.id,
      expect.objectContaining({ kindOverride: 'auto', initialPrompt: GOAL }),
    );
  });

  it('keeps Start blank in the header and Reset in the card once something is written', async () => {
    await openPage();

    screen.getByRole('button', { name: /start blank/i });
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();

    fireEvent.change(textBox('Goal'), { target: { value: GOAL } });

    expect(screen.getAllByRole('button', { name: 'Reset' })).toHaveLength(1);
  });

  it('creates the session and starts one agent with the ask Auto could not place', async () => {
    useAppStore.setState({ startSessionFromDraft: startThenRun, loadSetting: noSetting });
    await openPage();

    fireEvent.change(textBox('Goal'), { target: { value: GOAL } });
    fireEvent.click(startButton());

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent).toHaveBeenCalledWith(
      cameFrom.id,
      expect.objectContaining({ kindOverride: 'auto', initialPrompt: GOAL }),
    );
  });

  it('reads ~ and the workflow name as plain words and starts a Lead with the goal as typed', async () => {
    useAppStore.setState({ startSessionFromDraft: startThenRun, loadSetting: noSetting });
    await openPage();

    fireEvent.change(textBox('Goal'), { target: { value: `~Scout, plan, build ${GOAL}` } });
    expect(isAuto()).toBe(true);
    fireEvent.click(startButton());

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[0]).toBe(cameFrom.id);
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ kindOverride: 'auto' });
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(`~Scout, plan, build ${GOAL}`);
  });

  it('shows the level on every start, named like the run page', async () => {
    await openPage();
    await pickKind({ name: /^Preset/ });
    screen.getByRole('button', { name: LEVEL_CHIP });

    await pickKind({ name: /^Lead/ });
    screen.getByRole('button', { name: LEVEL_CHIP });
  });

  it('starts the preset Lead on the level you picked', async () => {
    const changeAutoLevel = vi.fn<AppStore['changeAutoLevel']>(async () => undefined);
    useAppStore.setState({
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
      loadWorkspaceValue: noWorkspaceValue,
      changeAutoLevel,
    });
    await openPage();
    await pickKind({ name: /^Preset/ });
    await pickLevel({ level: 4 });
    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(changeAutoLevel).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: cameFrom.id, level: 4 }),
    );
  });

  it('offers the workflow that fits inside the box, takes it on Tab and gives the Lead it starts that workflow', async () => {
    useAppStore.setState({
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
    });
    await openPage();
    typeGoal(GOAL);
    expect(offerOf()).toBeNull();

    typeGoal(FITTING_GOAL);
    expect(offerOf()).toBeNull();
    await waitFor(() => expect(offerOf()).not.toBeNull(), { timeout: 3000 });
    expect(document.querySelector('[data-run-route-line]')?.textContent).not.toContain(
      'Scout, plan, build',
    );
    fireEvent.keyDown(textBox('Goal'), { key: 'Tab' });

    expect(offerOf()).toBeNull();
    expect(isPicked({ name: /^Preset/ })).toBe(true);
    openWorkflowControlOf({ name: WORKFLOW_NAME });
    expect(
      screen.getByRole<HTMLInputElement>('checkbox', { name: 'Keep its steps as written' }).checked,
    ).toBe(true);
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]).toMatchObject({
      workflowId: PRESET_ID,
      presetCloseness: 'follow',
    });
    fireEvent.click(startButton());

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(FITTING_GOAL);
  });

  it('hides the suggestion on Escape and never starts a workflow nobody took', async () => {
    useAppStore.setState({ startSessionFromDraft: startThenRun, loadSetting: noSetting });
    await openPage();
    typeGoal(FITTING_GOAL);

    await pressEscapeAtFirstPaintOfOffer();

    expect(offerOf()).toBeNull();
    expect(isAuto()).toBe(true);
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.workflowId ?? null).toBeNull();
    fireEvent.click(startButton());
    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(FITTING_GOAL);
  });

  it('reads a draft whose workflow is gone as Auto and still starts', async () => {
    useAppStore.setState({ startSessionFromDraft: startThenRun, loadSetting: noSetting });
    useAppStore.getState().patchSessionDraft({
      workspaceId: WORKSPACE_ID,
      patch: {
        startKind: 'workflow',
        startShape: 'preset',
        workflowId: brandedId<WorkflowId>({ value: 'wf-deleted' }),
        hasChosenStart: true,
      },
    });
    await openPage();

    expect(isAuto()).toBe(true);
    typeGoal(GOAL);
    fireEvent.click(startButton());

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(GOAL);
  });

  it('writes no workflow for Auto and the workflow id for a pick', async () => {
    useAppStore.setState({
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
    });
    await openPage();

    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.workflowId ?? null).toBeNull();
    await pickKind({ name: /^Preset/ });
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.workflowId).toBe(PRESET_ID);
    await pickKind({ name: /^Lead/ });
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.workflowId).toBeNull();
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.startKind).toBe('auto');
  });

  it('starts the preset you picked and follows it when you say so', async () => {
    useAppStore.setState({
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
    });
    await openPage();
    await pickKind({ name: /^Preset/ });
    typeGoal(GOAL);

    openWorkflowControlOf({ name: WORKFLOW_NAME });
    const steps = screen.getByRole('list', { name: 'Workflow steps' });
    expect(within(steps).getAllByRole('listitem')).toHaveLength(1);
    screen.getByText('The Lead runs its one step as written.');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Keep its steps as written' }));
    screen.getByText(`The Lead starts from ${WORKFLOW_NAME} and says why when it changes a step.`);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Keep its steps as written' }));
    screen.getByText('The Lead runs its one step as written.');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ kindOverride: 'auto' });
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(GOAL);
  });

  it('starts a Lead with the goal', async () => {
    useAppStore.setState({ startSessionFromDraft: startThenRun, loadSetting: noSetting });
    await openPage();
    await pickKind({ name: /^Lead/ });

    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent).toHaveBeenCalledWith(
      cameFrom.id,
      expect.objectContaining({ kindOverride: 'auto', initialPrompt: GOAL }),
    );
  });

  it('keeps the goal and offers Retry when the start fails, and Retry starts it', async () => {
    const failOnce = vi.fn<AppStore['startSessionFromDraft']>();
    failOnce.mockRejectedValueOnce(new Error('The folder is locked by another window'));
    failOnce.mockImplementation(startThenRun);
    useAppStore.setState({
      startSessionFromDraft: failOnce,
      loadSetting: noSetting,
    });
    await openPage();
    await pickKind({ name: /^Preset/ });
    typeGoal(GOAL);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    expect(await screen.findByText('The folder is locked by another window')).toBeDefined();
    expect(textBox('Goal').value).toBe(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
  });

  it('drops a late answer once you left the page', async () => {
    const late: { fail: (error: Error) => void } = { fail: () => undefined };
    const pending: AppStore['startSessionFromDraft'] = () =>
      new Promise((_resolve, reject) => {
        late.fail = reject;
      });
    useAppStore.setState({ startSessionFromDraft: pending, loadSetting: noSetting });
    await openPage();
    await pickKind({ name: /^Lead/ });
    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await settle();

    cleanup();
    late.fail(new Error('Late failure'));
    await settle();
    await renderPage();

    expect(screen.queryByText('Late failure')).toBeNull();
    screen.getByRole('button', { name: 'Start' });
  });

  it('attaches a task on any kind, starts on it, and Remove takes it off', async () => {
    const start = vi.fn<AppStore['startSessionFromDraft']>(startThenRun);
    useAppStore.setState({ startSessionFromDraft: start, loadSetting: noSetting });
    await openPage();
    await pickKind({ name: /^Lead/ });
    screen.getByRole('combobox', { name: 'Pick from Tasks' });

    act(() =>
      useAppStore.getState().patchSessionDraft({
        workspaceId: WORKSPACE_ID,
        patch: { pickedIssues: [TASK], workflowGoal: TASK.goal },
      }),
    );
    await settle();
    expect(screen.queryByRole('combobox', { name: 'Pick from Tasks' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(start.mock.calls[0]?.[0].start).toMatchObject({
      kind: 'task',
      candidates: [TASK],
      goal: TASK.goal,
    });
    cleanup();

    useAppStore.getState().patchSessionDraft({
      workspaceId: WORKSPACE_ID,
      patch: { pickedIssues: [TASK], startKind: 'auto', startShape: null },
    });
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Remove NW-88' }));
    await settle();
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.pickedIssues).toEqual([]);
    screen.getByRole('combobox', { name: 'Pick from Tasks' });
  });

  it('asks on Esc with a goal in the form, and Reset clears the draft in place', async () => {
    await openPage();
    await pickKind({ name: /^Preset/ });
    typeGoal(GOAL);

    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    await settle();
    screen.getByText('Keep this draft?');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await settle();
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.workflowGoal ?? '').toBe('');
    expect(useAppStore.getState().openSessionDraftWorkspaceId).toBe(WORKSPACE_ID);
  });
});

const withRunDefault = (): void => {
  useAppStore.setState({
    workspaceOverrides: {
      [WORKSPACE_ID]: {
        ...EMPTY_OVERRIDES,
        workflowRules: { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: 8 },
      },
    },
    startSessionFromDraft: startThenRun,
    loadSetting: noSetting,
  });
};

describe('New session limit by kind', () => {
  const RUN_DEFAULT = /^Limit: \$8\.00 · default$/;

  type TypeLimitParams = {
    readonly usd: string;
  };

  const typeLimit = async ({ usd }: TypeLimitParams): Promise<void> => {
    fireEvent.click(screen.getByRole('button', { name: /^Limit: / }));
    await settle();
    fireEvent.change(screen.getByRole('textbox', { name: 'Other amount' }), {
      target: { value: usd },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use this limit' }));
    await settle();
  };

  it('starts every kind from the Run defaults limit', async () => {
    withRunDefault();
    await openPage();

    screen.getByRole('button', { name: RUN_DEFAULT });
    await pickKind({ name: /^Preset/ });
    screen.getByRole('button', { name: RUN_DEFAULT });
    await pickKind({ name: /^Lead/ });
    screen.getByRole('button', { name: RUN_DEFAULT });
  });

  it('starts a Lead in the named session with the limit you typed', async () => {
    withRunDefault();
    await openPage();
    await typeLimit({ usd: '3' });
    typeGoal(GOAL);
    fireEvent.click(startButton());

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[0]).toBe(cameFrom.id);
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ kindOverride: 'auto', limitUsd: 3 });
  });

  it('starts a Preset run as a Lead under the Run defaults limit', async () => {
    withRunDefault();
    await openPage();
    await pickKind({ name: /^Preset/ });
    typeGoal(GOAL);
    screen.getByRole('button', { name: RUN_DEFAULT });

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ kindOverride: 'auto' });
  });

  it('keeps a typed amount when the kind changes', async () => {
    withRunDefault();
    await openPage();
    await pickKind({ name: /^Preset/ });
    await typeLimit({ usd: '3' });

    await pickKind({ name: /^Lead/ });

    screen.getByRole('button', { name: 'Limit: $3.00' });
  });
});

describe('New session settings row', () => {
  beforeEach(withRunDefault);

  const chipNames = (): ReadonlyArray<string> =>
    within(footerOf())
      .getAllByRole('button')
      .map(
        (button) =>
          button.getAttribute('data-setting-chip') ??
          button.getAttribute('aria-label') ??
          button.textContent ??
          '',
      );

  it('lists the settings a kind uses in one row and hides what it cannot use', async () => {
    await openPage();

    await pickKind({ name: /^Preset/ });
    expect(chipNames()).toEqual(
      expect.arrayContaining([expect.stringMatching(/level 3/), expect.stringMatching(/^Limit/)]),
    );
    expect(chipNames()).not.toContain('Edits');
    expect(screen.queryByRole('combobox', { name: 'Role' })).toBeNull();
  });

  it('lays the footer out in two rows, what to work on first, then how to run it with Start', async () => {
    await openPage();
    await pickKind({ name: /^Preset/ });

    const [workOn, runWith] = Array.from(
      footerOf().querySelectorAll<HTMLElement>('[data-composer-footer-row]'),
    );
    if (workOn === undefined || runWith === undefined) {
      throw new Error('The footer has two rows.');
    }
    const first = within(workOn);
    first.getByRole('button', { name: 'Add to message' });
    first.getByRole('button', { name: /^Workflow / });
    expect(first.queryByRole('button', { name: LEVEL_CHIP })).toBeNull();
    const second = within(runWith);
    second.getByRole('button', { name: LEVEL_CHIP });
    second.getByRole('button', { name: /^Limit: / });
    expect(second.queryByRole('button', { name: /^Hint:/ })).toBeNull();
    second.getByRole('button', { name: /^Model: / });
    second.getByRole('button', { name: 'Start' });
  });

  it('offers only Auto and the three weights in the model popover', async () => {
    await openPage();

    fireEvent.click(within(footerOf()).getByRole('button', { name: 'Model: Auto' }));
    await settle();

    const popover = within(screen.getByRole('dialog', { name: 'Model for this run' }));
    expect(popover.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Auto',
      'Light',
      'Standard',
      'Heavy',
    ]);
    popover.getByText('The Lead decides the weight, agent by agent.');
    expect(popover.queryByRole('button', { name: 'Cursor' })).toBeNull();
  });

  it('opens a popover from every chip of the row', async () => {
    await openPage();
    await pickKind({ name: /^Preset/ });

    const row = within(footerOf());
    const chips: ReadonlyArray<RegExp> = [LEVEL_CHIP, /^Limit: /];
    for (const name of chips) {
      fireEvent.click(row.getByRole('button', { name }));
      await settle();
      expect(screen.getAllByRole('dialog').length).toBeGreaterThan(0);
      fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
      await settle();
    }
  });

  it('never writes the mode of the level over the mode the session starts with', async () => {
    useAppStore.setState({
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
      loadWorkspaceValue: noWorkspaceValue,
      changeAutoLevel: vi.fn<AppStore['changeAutoLevel']>(async () => undefined),
    });
    await openPage();
    await pickKind({ name: /^Lead/ });
    typeGoal(GOAL);
    await pickLevel({ level: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(setToolMode).not.toHaveBeenCalled();
  });

  it('starts the Lead on the level picked for it', async () => {
    const changeAutoLevel = vi.fn<AppStore['changeAutoLevel']>(async () => undefined);
    useAppStore.setState({
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
      loadWorkspaceValue: noWorkspaceValue,
      changeAutoLevel,
    });
    await openPage();
    await pickKind({ name: /^Lead/ });
    typeGoal(GOAL);
    await pickLevel({ level: 4 });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(changeAutoLevel).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: cameFrom.id, level: 4 }),
    );
  });
});

describe('New session guidance', () => {
  it('draws no Hint chip while none is set, and Limit stays', async () => {
    await openPage();

    expect(within(footerOf()).queryByRole('button', { name: /^Hint:/ })).toBeNull();
    within(footerOf()).getByRole('button', { name: /^Limit: / });
  });

  it('draws the Hint chip once the plus menu asks for it', async () => {
    await openPage();

    fireEvent.click(within(footerOf()).getByRole('button', { name: 'Add to message' }));
    await settle();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add a hint' }));
    await settle();

    within(footerOf()).getByRole('button', { name: /^Hint: none/ });
  });

  const noLoad = async (): Promise<void> => undefined;
  const savedSettingsOpen = { loadWorkspaceOverrides: noLoad, loadWorkspaceProfile: noLoad };

  const withWorkspaceGuidance = (): void => {
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE_ID]: {
          ...EMPTY_OVERRIDES,
          workflowRules: { ...DEFAULT_WORKFLOW_RULES, standingGuidance: WORKSPACE_GUIDANCE },
        },
      },
      startSessionFromDraft: startThenRun,
      loadSetting: noSetting,
    });
  };

  const guidanceChip = (): HTMLElement =>
    within(footerOf()).getByRole('button', {
      name: /^Hint:/,
    });

  const editGuidance = async (text: string): Promise<void> => {
    fireEvent.click(guidanceChip());
    await settle();
    const popover = screen.getByRole('dialog', { name: 'Hint for this run' });
    fireEvent.change(within(popover).getByRole('textbox', { name: 'Hint text' }), {
      target: { value: text },
    });
    await settle();
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    await settle();
  };

  const kickoffOf = (): string => {
    const prompt = spawnAgent.mock.calls[0]?.[1].initialPrompt;
    return prompt ?? '';
  };

  it('shows the workspace guidance on every kind with its tag', async () => {
    withWorkspaceGuidance();
    await openPage();

    for (const name of [/^Lead/, /^Preset/]) {
      await pickKind({ name });
      expect(guidanceChip().getAttribute('aria-label')).toBe('Hint: set, from Harborline');
    }
  });

  it('says who reads it for the kind you pressed', async () => {
    withWorkspaceGuidance();
    await openPage();
    const readers: ReadonlyArray<readonly [RegExp, string]> = [
      [/^Lead/, 'Read by the Lead and the agents it starts.'],
      [/^Preset/, 'Read by the Lead and the agents it starts.'],
    ];
    for (const [name, line] of readers) {
      await pickKind({ name });
      fireEvent.click(guidanceChip());
      await settle();
      within(screen.getByRole('dialog', { name: 'Hint for this run' })).getByText(line);
      fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
      await settle();
    }
  });

  it('hands the guidance you wrote to the Lead kickoff', async () => {
    withWorkspaceGuidance();
    await openPage();
    await pickKind({ name: /^Lead/ });
    await editGuidance(RUN_GUIDANCE);
    expect(guidanceChip().getAttribute('aria-label')).toBe('Hint: set, this run');
    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ guidance: RUN_GUIDANCE });
    expect(kickoffOf()).toBe(GOAL);
  });

  it('hands the workspace guidance to the Auto agent when you leave it alone', async () => {
    withWorkspaceGuidance();
    await openPage();
    await pickKind({ name: /^Lead/ });
    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      guidance: WORKSPACE_GUIDANCE,
    });
  });

  it('hands the guidance you wrote to a preset Lead', async () => {
    withWorkspaceGuidance();
    await openPage();
    await pickKind({ name: /^Preset/ });
    await editGuidance(RUN_GUIDANCE);
    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      guidance: RUN_GUIDANCE,
    });
  });

  it('sends an empty guidance when you press No hint', async () => {
    withWorkspaceGuidance();
    await openPage();
    await pickKind({ name: /^Preset/ });
    fireEvent.click(guidanceChip());
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'No hint' }));
    await settle();
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    await settle();
    expect(guidanceChip().getAttribute('aria-label')).toBe('Hint: none, this run');
    typeGoal(GOAL);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ guidance: '' });
  });

  it('puts the workspace guidance back with Use the default', async () => {
    withWorkspaceGuidance();
    await openPage();
    await pickKind({ name: /^Lead/ });
    await editGuidance(RUN_GUIDANCE);
    fireEvent.click(guidanceChip());
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Use the default' }));
    await settle();

    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.guidance).toBeNull();
    expect(guidanceChip().getAttribute('aria-label')).toBe('Hint: set, from Harborline');
  });

  it('marks the chip with a dot while a hint is set, and not when there is none', async () => {
    withWorkspaceGuidance();
    await openPage();

    expect(guidanceChip().querySelector('[data-composer-setting-mark]')).not.toBeNull();
    expect(guidanceChip().textContent).toBe('Hint');

    fireEvent.click(guidanceChip());
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'No hint' }));
    await settle();
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    await settle();

    expect(guidanceChip().querySelector('[data-composer-setting-mark]')).toBeNull();
  });

  it('names the default and this session in two blocks, with the source', async () => {
    withWorkspaceGuidance();
    await openPage();
    await editGuidance(RUN_GUIDANCE);

    fireEvent.click(guidanceChip());
    await settle();

    const popover = within(screen.getByRole('dialog', { name: 'Hint for this run' }));
    const defaults = within(popover.getByRole('region', { name: 'Default' }));
    defaults.getByText('from Harborline');
    defaults.getByText(WORKSPACE_GUIDANCE);
    const session = within(popover.getByRole('region', { name: 'For this session' }));
    session.getByText('Custom for this session');
  });

  it('makes the hint of this session the default in one click, then follows it', async () => {
    withWorkspaceGuidance();
    const patchWorkspaceOverrides = vi.fn<AppStore['patchWorkspaceOverrides']>(async () => {});
    useAppStore.setState({ ...savedSettingsOpen, patchWorkspaceOverrides });
    await openPage();
    await editGuidance(RUN_GUIDANCE);
    fireEvent.click(guidanceChip());
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Make this the default' }));
    await settle();

    expect(patchWorkspaceOverrides).toHaveBeenCalledTimes(1);
    expect(patchWorkspaceOverrides.mock.calls[0]?.[0]).toMatchObject({
      workspaceId: WORKSPACE_ID,
      patch: { workflowRules: { standingGuidance: RUN_GUIDANCE } },
    });
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.guidance).toBeNull();
  });

  it('keeps the hint of this session and says so when the default fails to save', async () => {
    withWorkspaceGuidance();
    const patchWorkspaceOverrides = vi.fn<AppStore['patchWorkspaceOverrides']>(async () => {
      throw new Error('The settings file is locked');
    });
    useAppStore.setState({ ...savedSettingsOpen, patchWorkspaceOverrides });
    await openPage();
    await editGuidance(RUN_GUIDANCE);
    fireEvent.click(guidanceChip());
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Make this the default' }));
    await settle();

    screen.getByText("Couldn't save the default. Try again.");
    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.guidance).toBe(RUN_GUIDANCE);
  });

  it('keeps the guidance you wrote when you switch kind', async () => {
    withWorkspaceGuidance();
    await openPage();
    await pickKind({ name: /^Preset/ });
    await editGuidance(RUN_GUIDANCE);

    await pickKind({ name: /^Lead/ });

    expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]?.guidance).toBe(RUN_GUIDANCE);
    expect(guidanceChip().getAttribute('aria-label')).toBe('Hint: set, this run');
  });

  it('keeps the guidance when the start fails, and Retry sends it again', async () => {
    withWorkspaceGuidance();
    const failOnce = vi.fn<AppStore['startSessionFromDraft']>();
    failOnce.mockRejectedValueOnce(new Error('The folder is locked by another window'));
    failOnce.mockImplementation(startThenRun);
    useAppStore.setState({ startSessionFromDraft: failOnce });
    await openPage();
    await pickKind({ name: /^Lead/ });
    await editGuidance(RUN_GUIDANCE);
    typeGoal(GOAL);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    expect(await screen.findByText('The folder is locked by another window')).toBeDefined();
    expect(guidanceChip().getAttribute('aria-label')).toBe('Hint: set, this run');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ guidance: RUN_GUIDANCE });
  });
});
