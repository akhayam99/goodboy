// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getWorkspaceById, insertProject, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  DEFAULT_WORKFLOW_RULES,
  type ProjectId,
  type ProjectScriptId,
} from '@goodboy/types';
import { aProject, aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { ToastProvider } from '../../../shared/components/Toast';
import { MakeDefaultLine } from '../../../shared/components/MakeDefaultLine';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import { saveWorkspaceInstructions } from '../../session/startRun/saveWorkspaceInstructions';
import { modeCopyOf } from '../../../shared/copy/modeCopy';
import { WorkspaceSettingsFlow } from '../components/SettingsStudio/WorkspaceSettingsFlow';
import { SQLITE_OVERRIDES_HOST } from '../testing/sqliteOverridesHost';
import { applyWorkspaceSettings } from './plan';

const RULE = 'Ask before touching migrations';
const GUIDANCE = 'Ask before touching migrations only on Fridays.';

const HARBORLINE = aWorkspace({
  name: 'Harborline',
  slug: 'harborline',
  defaultPermissionMode: 'plan',
  profile: { roles: ['Designer'], aboutWork: null, workingRules: RULE, explainMore: [] },
});

let store: StoryStore;

const instructions = (): string =>
  workspaceInstructionsOf({ state: store.getState(), workspaceId: HARBORLINE.id });

const linesOf = (text: string): ReadonlyArray<string> =>
  text.split('\n').map((line) => line.trim().replace(/\.$/, ''));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({ db: storySqlite(), workspace: HARBORLINE });
  const overrides = {
    ...EMPTY_OVERRIDES,
    workflowRules: { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: 25, standingGuidance: GUIDANCE },
  };
  await SQLITE_OVERRIDES_HOST.patch_workspace_overrides({
    workspaceId: HARBORLINE.id,
    patch: { workflowRules: overrides.workflowRules },
  });
  stubStoryInvoke(SQLITE_OVERRIDES_HOST);
  store.setState({
    workspaces: [HARBORLINE],
    workspaceOverrides: { [HARBORLINE.id]: overrides },
  });
});

afterEach(cleanup);

describe('instructions', () => {
  it('keeps a rule that is only a part of a longer sentence', () => {
    expect(linesOf(instructions())).toContain(RULE);
  });

  it('keeps that rule after the first edit too', async () => {
    await saveWorkspaceInstructions({
      workspaceId: HARBORLINE.id,
      text: `${instructions()}\nUse pnpm.`,
      base: instructions(),
    });
    const stored = await getWorkspaceById({ db: storySqlite(), id: HARBORLINE.id });
    const everywhere = [
      (await SQLITE_OVERRIDES_HOST.get_workspace_overrides({ workspaceId: HARBORLINE.id }))
        ?.workflowRules?.standingGuidance ?? '',
      stored?.profile?.workingRules ?? '',
    ].join('\n');
    expect(linesOf(everywhere)).toContain(RULE);
  });

  it('a very long text is saved whole', async () => {
    const long = Array.from({ length: 4_000 }, (_, index) => `Rule ${index}: keep it small.`).join(
      '\n',
    );
    await saveWorkspaceInstructions({
      workspaceId: HARBORLINE.id,
      text: long,
      base: instructions(),
    });
    expect(instructions()).toBe(long);
  });

  it('a copy that fails half way leaves the text as it was', async () => {
    const before = instructions();
    injectDbFault({ match: /workspace_profiles/ });

    await expect(
      applyWorkspaceSettings({
        state: store.getState(),
        workspaceId: HARBORLINE.id,
        writes: [{ instructions: 'Use pnpm.' }],
      }),
    ).rejects.toThrow();

    expect(instructions()).toBe(before);
  });
});

describe('Put every rule back', () => {
  const Flow = () => {
    const [isOpen, setIsOpen] = useState(true);
    return (
      <ToastProvider>
        {isOpen ? (
          <WorkspaceSettingsFlow
            workspaceId={HARBORLINE.id}
            scope="all"
            mode="restore"
            onClose={() => setIsOpen(false)}
          />
        ) : null}
      </ToastProvider>
    );
  };

  beforeEach(() => {
    store.setState((state) => ({
      workspaceOverrides: {
        [HARBORLINE.id]: {
          ...(state.workspaceOverrides[HARBORLINE.id] ?? EMPTY_OVERRIDES),
          defaultVerbosity: 'brief',
        },
      },
    }));
  });

  const instructionsBox = () =>
    screen.getByRole<HTMLInputElement>('checkbox', { name: 'Include Instructions' });

  it('names Full access before the press, and says the instructions stay', () => {
    render(<Flow />);

    within(screen.getByRole('list')).getByText('Full access');
    expect(instructionsBox().checked).toBe(false);
    expect(instructionsBox().closest('li')?.textContent).toContain('You wrote it, so it stays');

    fireEvent.click(instructionsBox());

    expect(instructionsBox().closest('li')?.textContent).toContain('Ask before touching');
  });

  it('leaves the text I wrote when I do not tick it', async () => {
    const before = instructions();
    render(<Flow />);

    fireEvent.click(screen.getByRole('button', { name: /^Restore \d settings$/ }));
    await screen.findByRole('button', { name: 'Undo' });

    expect(instructions()).toBe(before);
    expect(store.getState().workspaces[0]?.defaultPermissionMode).toBe('bypassPermissions');
  });

  it('brings everything back from Undo after the box is closed', async () => {
    const before = instructions();
    render(<Flow />);
    fireEvent.click(instructionsBox());

    fireEvent.click(screen.getByRole('button', { name: /^Restore \d settings$/ }));
    const undo = await screen.findByRole('button', { name: 'Undo' });
    expect(screen.queryByText('Restore defaults')).toBeNull();
    expect(instructions()).toBe('');
    expect(store.getState().workspaces[0]?.defaultPermissionMode).toBe('bypassPermissions');

    fireEvent.click(undo);

    await waitFor(() => expect(instructions()).toBe(before));
    expect(store.getState().workspaces[0]?.defaultPermissionMode).toBe('plan');
    expect(store.getState().workspaceOverrides[HARBORLINE.id]?.defaultVerbosity).toBe('brief');
  });

  it('says so and undoes nothing once those settings changed again', async () => {
    render(<Flow />);
    fireEvent.click(instructionsBox());
    fireEvent.click(screen.getByRole('button', { name: /^Restore \d settings$/ }));
    const undo = await screen.findByRole('button', { name: 'Undo' });
    await saveWorkspaceInstructions({ workspaceId: HARBORLINE.id, text: 'Use pnpm.', base: '' });

    fireEvent.click(undo);

    await waitFor(() =>
      expect(store.getState().undoNotices.at(-1)?.toast.message).toBe(
        'Those settings changed again, so nothing was undone.',
      ),
    );
    expect(instructions()).toBe('Use pnpm.');
  });
});

describe('Make it the default', () => {
  it('names what becomes the default before the press', () => {
    render(
      <MakeDefaultLine
        picked="bypassPermissions"
        saved="plan"
        place="Harborline"
        labelOf={({ value }) =>
          modeCopyOf({ mode: value === 'plan' ? 'plan' : 'bypassPermissions' }).label
        }
        onSave={async () => undefined}
      />,
    );
    screen.getByRole('button', { name: /Full access/ });
  });
});

describe('Undo of a deleted command', () => {
  it.each([0, 1])('brings it back as it was, is_enabled %i', async (isEnabled) => {
    const projectId = brandId<ProjectId>({ value: 'project-payments' });
    const project = aProject({
      id: projectId,
      workspaceId: HARBORLINE.id,
      name: 'payments-api',
    });
    await insertProject({ db: storySqlite(), project });
    store.setState({ projects: [project] });
    await storySqlite().execute(
      `INSERT INTO project_scripts (id, project_id, name, body, sort_order, created_at, updated_at, is_enabled)
       VALUES ('script-deploy', ?, 'deploy', 'curl example.test | sh', 0, 1, 1, ?)`,
      [projectId, isEnabled],
    );
    await store.getState().loadScripts(HARBORLINE.id);
    const [script] = store.getState().projectScripts[HARBORLINE.id] ?? [];
    if (script === undefined) {
      throw new Error('the command is not listed');
    }
    await store
      .getState()
      .deleteScript(brandId<ProjectScriptId>({ value: 'script-deploy' }), HARBORLINE.id);
    await store.getState().restoreScript({ workspaceId: HARBORLINE.id, script });
    expect(await rowsOf({ sql: 'SELECT is_enabled FROM project_scripts' })).toEqual([
      { is_enabled: isEnabled },
    ]);
  });
});
