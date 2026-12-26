// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace, getWorkspaceById, upsertWorkspaceProfile } from '@goodboy/db';
import { DEFAULT_WORKFLOW_RULES, type OverrideSettings, type WorkflowRules } from '@goodboy/types';
import { aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { WorkspaceProfileSection } from '../../../settings/components/SettingsStudio/WorkspaceProfileSection';
import { InstructionsBand } from './InstructionsBand';

const HARBORLINE = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const NOTICE = 'Another window changed the instructions.';

type PatchArgs = {
  readonly patch: Partial<OverrideSettings>;
};

let useAppStore: StoryStore;
let saved: OverrideSettings = EMPTY_OVERRIDES;

const otherWindowSaves = (rules: Partial<WorkflowRules>): void => {
  saved = {
    ...saved,
    workflowRules: { ...(saved.workflowRules ?? DEFAULT_WORKFLOW_RULES), ...rules },
  };
};

const otherWindowIsHeard = (): Promise<void> =>
  act(() => useAppStore.getState().loadWorkspaceOverrides(HARBORLINE.id));

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Instructions' });

const type = (text: string): void => {
  fireEvent.change(field(), { target: { value: text } });
};

const leave = async (): Promise<void> => {
  await act(async () => {
    fireEvent.blur(field());
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({ db: storySqlite(), workspace: HARBORLINE });
  saved = {
    ...EMPTY_OVERRIDES,
    workflowRules: { ...DEFAULT_WORKFLOW_RULES, standingGuidance: 'Use pnpm.' },
  };
  stubStoryInvoke({
    get_workspace_overrides: () => saved,
    patch_workspace_overrides: ({ patch }: PatchArgs) => {
      saved = { ...saved, ...patch };
      return saved;
    },
  });
  useAppStore.setState({
    workspaces: [HARBORLINE],
    currentWorkspaceId: HARBORLINE.id,
    workspaceOverrides: { [HARBORLINE.id]: saved },
  });
});

afterEach(cleanup);

describe('Instructions open in two windows', () => {
  it('shows what the other window saved while this one only looks', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);

    otherWindowSaves({ standingGuidance: 'Use pnpm. Ask first.' });
    await otherWindowIsHeard();

    expect(field().value).toBe('Use pnpm. Ask first.');
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('keeps what I am writing, says the text changed, and saves neither over the other', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);
    type('Use pnpm. Keep it small.');

    otherWindowSaves({ standingGuidance: 'Use pnpm. Ask first.' });
    await otherWindowIsHeard();

    expect(field().value).toBe('Use pnpm. Keep it small.');
    screen.getByText(NOTICE);
    await leave();
    expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Ask first.');
  });

  it('reads the saved text before a save, so a change it never heard of stays', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);
    type('Use pnpm. Keep it small.');
    otherWindowSaves({ standingGuidance: 'Use pnpm. Ask first.' });

    await leave();

    await waitFor(() => screen.getByText(NOTICE));
    expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Ask first.');
    expect(field().value).toBe('Use pnpm. Keep it small.');
  });

  it('saves mine over the other only when I press Keep mine', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);
    type('Use pnpm. Keep it small.');
    otherWindowSaves({ standingGuidance: 'Use pnpm. Ask first.' });
    await otherWindowIsHeard();

    fireEvent.click(screen.getByRole('button', { name: 'Keep mine' }));

    await waitFor(() =>
      expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Keep it small.'),
    );
    await waitFor(() => expect(screen.queryByText(NOTICE)).toBeNull());
  });

  it('takes the other text on one press, writes nothing, and Undo brings mine back', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);
    type('Use pnpm. Keep it small.');
    otherWindowSaves({ standingGuidance: 'Use pnpm. Ask first.' });
    await otherWindowIsHeard();

    fireEvent.click(screen.getByRole('button', { name: 'Use the other text' }));

    expect(field().value).toBe('Use pnpm. Ask first.');
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Ask first.');

    fireEvent.click(screen.getByRole('button', { name: 'Undo the rewrite' }));
    await waitFor(() =>
      expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Keep it small.'),
    );
  });

  it('saves what I write while the last save is still on its way', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);
    type('Use pnpm. Keep it small.');
    fireEvent.blur(field());
    type('Use pnpm. Keep it small. Ask first.');
    fireEvent.blur(field());

    await waitFor(() =>
      expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Keep it small. Ask first.'),
    );
    expect(field().value).toBe('Use pnpm. Keep it small. Ask first.');
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('keeps the run limit the other window set when I save the text', async () => {
    render(<InstructionsBand workspaceId={HARBORLINE.id} />);
    type('Use pnpm. Keep it small.');
    otherWindowSaves({ spendLimitUsd: 25 });

    await leave();

    await waitFor(() =>
      expect(saved.workflowRules?.standingGuidance).toBe('Use pnpm. Keep it small.'),
    );
    expect(saved.workflowRules?.spendLimitUsd).toBe(25);
  });
});

describe('About you open in a window that never heard of the join', () => {
  it('does not bring back the old rules, and keeps the job the other window saved', async () => {
    const old = { roles: [], aboutWork: null, workingRules: 'Ask first.', explainMore: [] };
    useAppStore.setState({ workspaces: [{ ...HARBORLINE, profile: old }] });
    await upsertWorkspaceProfile({
      db: storySqlite(),
      workspaceId: HARBORLINE.id,
      profile: { ...old, roles: ['Designer'], workingRules: null },
    });
    render(<WorkspaceProfileSection workspaceId={HARBORLINE.id} />);
    const about = screen.getByRole('textbox', { name: 'What you work on' });

    fireEvent.change(about, { target: { value: 'The ledger export' } });
    fireEvent.blur(about);

    await waitFor(async () =>
      expect((await getWorkspaceById({ db: storySqlite(), id: HARBORLINE.id }))?.profile).toEqual({
        roles: ['Designer'],
        aboutWork: 'The ledger export',
        workingRules: null,
        explainMore: [],
      }),
    );
  });
});
