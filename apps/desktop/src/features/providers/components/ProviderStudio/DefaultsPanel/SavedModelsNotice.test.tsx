// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getSetting, insertProject, insertWorkspace, setSetting } from '@goodboy/db';
import type { OverrideSettings, Project } from '@goodboy/types';
import { EMPTY_OVERRIDES, aProject, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { SavedModelsNotice } from './SavedModelsNotice';

const WORKSPACE = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const OTHER_WORKSPACE = aWorkspace({ name: 'Northwind', slug: 'northwind' });
const WORKSPACE_ID = WORKSPACE.id;
const OTHER_WORKSPACE_ID = OTHER_WORKSPACE.id;

const PAYMENTS = aProject({
  workspaceId: WORKSPACE_ID,
  name: 'payments-api',
  rootPath: '/tmp/payments-api',
});

const LEDGER = aProject({
  workspaceId: WORKSPACE_ID,
  name: 'ledger-core',
  rootPath: '/tmp/ledger-core',
});

const PAYMENTS_SAVED = {
  taskModels: {
    workflow_orchestrator: { providerId: 'anthropic', model: 'claude-sonnet-5' },
    summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-5' },
  },
  roleModels: {
    planner: { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
    reviewer: { providerId: 'anthropic', model: 'claude-sonnet-5', effort: 'medium' },
  },
};

const LEDGER_SAVED = {
  taskModels: { rebase: { providerId: 'anthropic', model: 'claude-sonnet-5' } },
  roleModels: null,
};

const LEAD_PIN = { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'high' } as const;
const PLANNER_PIN = { providerId: 'codex', model: 'gpt-6.1-sol', effort: 'medium' } as const;
const SUMMARIZER = {
  summarizer: { providerId: 'anthropic', model: 'claude-sonnet-4-5' },
} as const;

type PagePinsParams = Pick<OverrideSettings, 'roleModels' | 'taskModels'>;

const setPagePins = ({ roleModels, taskModels }: PagePinsParams) =>
  useAppStore.setState({
    workspaceOverrides: { [WORKSPACE_ID]: { ...EMPTY_OVERRIDES, roleModels, taskModels } },
  });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: WORKSPACE });
  await insertWorkspace({ db, workspace: OTHER_WORKSPACE });
  setPagePins({ roleModels: null, taskModels: null });
});

afterEach(cleanup);

type SeedParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly saved: Readonly<Record<string, unknown>>;
};

const seed = async ({ projects, saved }: SeedParams) => {
  const db = storySqlite();
  for (const project of projects) {
    await insertProject({ db, project });
  }
  for (const [projectId, value] of Object.entries(saved)) {
    await setSetting(db, `legacy.projectModels.${projectId}`, JSON.stringify(value));
  }
  useAppStore.setState({ projects });
};

const savedOverrides = () => useAppStore.getState().workspaceOverrides[WORKSPACE_ID];

const open = () => render(<SavedModelsNotice workspaceId={WORKSPACE_ID} />);

type NameParams = {
  readonly name: string;
};

const discardButton = ({ name }: NameParams) =>
  screen.getByRole('button', { name: `Discard the saved settings of ${name}` });

const confirmDiscard = ({ name }: NameParams) =>
  fireEvent.click(
    within(
      screen.getByRole('dialog', { name: `Discard the saved settings of ${name}?` }),
    ).getByRole('button', { name: 'Discard' }),
  );

describe('SavedModelsNotice', () => {
  it('stays away when no page or project has saved model settings', async () => {
    await seed({ projects: [PAYMENTS], saved: {} });

    const { container } = open();

    await waitFor(() => expect(useAppStore.getState().savedProjectModels).toEqual({}));
    expect(container.textContent).toBe('');
  });

  it('ignores a project of another workspace', async () => {
    await seed({
      projects: [{ ...PAYMENTS, workspaceId: OTHER_WORKSPACE_ID }, LEDGER],
      saved: { [PAYMENTS.id]: PAYMENTS_SAVED },
    });

    const { container } = open();

    await waitFor(() =>
      expect(Object.keys(useAppStore.getState().savedProjectModels)).toEqual([PAYMENTS.id]),
    );
    expect(container.textContent).toBe('');
  });

  it('ignores a saved value that is not model settings', async () => {
    await seed({ projects: [PAYMENTS], saved: { [PAYMENTS.id]: { taskModels: 'x' } } });

    const { container } = open();

    await waitFor(() => expect(useAppStore.getState().savedProjectModels).toEqual({}));
    expect(container.textContent).toBe('');
  });

  it('counts the pins of the page and leaves the Lead pin out', async () => {
    setPagePins({ roleModels: { auto: LEAD_PIN, planner: PLANNER_PIN }, taskModels: SUMMARIZER });
    await seed({ projects: [], saved: {} });

    open();

    expect(await screen.findByText('2 models you fixed earlier are no longer used.')).toBeDefined();
  });

  it('stays away when the only pin is the Lead pin', async () => {
    setPagePins({ roleModels: { auto: LEAD_PIN }, taskModels: null });
    await seed({ projects: [], saved: {} });

    const { container } = open();

    await waitFor(() => expect(useAppStore.getState().savedProjectModels).toEqual({}));
    expect(container.textContent).toBe('');
  });

  it('counts one pin in the singular', async () => {
    setPagePins({ roleModels: null, taskModels: SUMMARIZER });
    await seed({ projects: [], saved: {} });

    open();

    expect(await screen.findByText('1 model you fixed earlier is no longer used.')).toBeDefined();
  });

  it('adds the pins saved by folders to the count', async () => {
    setPagePins({ roleModels: { planner: PLANNER_PIN }, taskModels: null });
    await seed({
      projects: [PAYMENTS, LEDGER],
      saved: { [PAYMENTS.id]: PAYMENTS_SAVED, [LEDGER.id]: LEDGER_SAVED },
    });

    open();

    expect(await screen.findByText('6 models you fixed earlier are no longer used.')).toBeDefined();
  });

  it('lists the page and each folder with what it had on Show, and offers no Apply', async () => {
    setPagePins({ roleModels: { planner: PLANNER_PIN }, taskModels: SUMMARIZER });
    await seed({
      projects: [PAYMENTS, LEDGER],
      saved: { [PAYMENTS.id]: PAYMENTS_SAVED, [LEDGER.id]: LEDGER_SAVED },
    });
    open();

    const show = await screen.findByRole('button', { name: 'Show' });
    expect(show.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(show);

    expect(screen.getByRole('button', { name: 'Hide' }).getAttribute('aria-expanded')).toBe('true');
    const list = screen.getByRole('list', { name: 'Saved model settings' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Models page: 2 pinsDiscard',
      'payments-api: orchestrator Sonnet 5, summaries Sonnet 4.5, 2 rolesDiscard',
      'ledger-core: history rewriter Sonnet 5Discard',
    ]);
    expect(screen.queryByText(/Apply/)).toBeNull();
  });

  it('discards the pins of the page behind a confirm and keeps the Lead pin', async () => {
    setPagePins({
      roleModels: { auto: LEAD_PIN, planner: PLANNER_PIN },
      taskModels: SUMMARIZER,
    });
    await seed({ projects: [], saved: {} });
    const { container } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Show' }));

    fireEvent.click(discardButton({ name: 'Models page' }));
    confirmDiscard({ name: 'Models page' });

    await waitFor(() => expect(container.textContent).toBe(''));
    expect(savedOverrides()?.taskModels ?? null).toBeNull();
    expect(savedOverrides()?.roleModels).toEqual({ auto: LEAD_PIN });
  });

  it('keeps the pins of the page and shows the reason when the write fails', async () => {
    setPagePins({ roleModels: { planner: PLANNER_PIN }, taskModels: null });
    await seed({ projects: [], saved: {} });
    stubStoryInvoke({
      patch_workspace_overrides: () => {
        throw new Error('settings file is locked');
      },
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Show' }));

    fireEvent.click(discardButton({ name: 'Models page' }));
    const confirm = screen.getByRole('dialog', {
      name: 'Discard the saved settings of Models page?',
    });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(within(confirm).getByRole('alert').textContent).toContain('locked'));
    expect(screen.getByText('1 model you fixed earlier is no longer used.')).toBeDefined();
    expect(savedOverrides()?.roleModels).toEqual({ planner: PLANNER_PIN });
  });

  it('discards one project at a time and leaves the page pins alone', async () => {
    setPagePins({ roleModels: { planner: PLANNER_PIN }, taskModels: null });
    await seed({
      projects: [PAYMENTS, LEDGER],
      saved: { [PAYMENTS.id]: PAYMENTS_SAVED, [LEDGER.id]: LEDGER_SAVED },
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Show' }));

    fireEvent.click(discardButton({ name: 'ledger-core' }));
    confirmDiscard({ name: 'ledger-core' });

    await waitFor(() =>
      expect(screen.getByText('5 models you fixed earlier are no longer used.')).toBeDefined(),
    );
    expect(await getSetting(storySqlite(), `legacy.projectModels.${LEDGER.id}`)).toBeNull();
    expect(await getSetting(storySqlite(), `legacy.projectModels.${PAYMENTS.id}`)).not.toBeNull();
    expect(savedOverrides()?.roleModels).toEqual({ planner: PLANNER_PIN });
  });

  it('hides the notice once the last saved project is discarded', async () => {
    await seed({ projects: [LEDGER], saved: { [LEDGER.id]: LEDGER_SAVED } });
    const { container } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Show' }));

    fireEvent.click(discardButton({ name: 'ledger-core' }));
    confirmDiscard({ name: 'ledger-core' });

    await waitFor(() => expect(container.textContent).toBe(''));
  });
});
