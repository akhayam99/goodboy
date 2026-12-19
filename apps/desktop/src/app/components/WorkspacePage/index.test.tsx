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
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../../store/storyHarness')).repoModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { WorkspacePage } from './index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const WAIT = { timeout: 5_000 };

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

let useAppStore: StoryStore;

const Harness = () => {
  const studio = useAppStore((state) => state.appStudio);
  if (studio?.kind !== 'workspace') {
    return null;
  }
  return (
    <WorkspacePage
      workspace={workspace}
      tab={studio.tab}
      section={studio.section ?? null}
      onClose={() => undefined}
    />
  );
};

const open = ({
  tab,
}: {
  readonly tab: 'overview' | 'projects' | 'workflows' | 'rules' | 'models' | null;
}): void => {
  useAppStore.getState().navigate({ studio: { kind: 'workspace', tab, section: null } });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ budget_rule_list: () => [], budget_alerts_list: () => [] });
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: WORKSPACE_ID });
});

afterEach(() => {
  cleanup();
});

type TabParams = {
  readonly name: string;
};

const tabOf = ({ name }: TabParams): HTMLElement =>
  within(screen.getByRole('tablist', { name: 'Workspace sections' })).getByRole('tab', { name });

describe('the Workspace page', () => {
  it('names the workspace in the head and lists its tabs', async () => {
    open({ tab: null });
    render(<Harness />);

    expect(await screen.findByRole('heading', { name: 'Harborline' }, WAIT)).toBeDefined();
    const tabs = within(screen.getByRole('tablist', { name: 'Workspace sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(['Overview', 'Projects', 'Workflows', 'Rules', 'Models']);
  });

  it('opens on Overview when the address names no tab', async () => {
    open({ tab: null });
    render(<Harness />);

    expect(
      await screen.findByText('No projects yet. Add a repo or a folder to start.', {}, WAIT),
    ).toBeDefined();
    expect(tabOf({ name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
  });

  it('opens the Projects tab from Edit details', async () => {
    open({ tab: 'overview' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit details' }, WAIT));

    expect(await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT)).toBeDefined();
    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'projects',
      section: null,
    });
  });

  it('shows Projects when its tab is picked', async () => {
    open({ tab: 'projects' });
    render(<Harness />);

    expect(await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT)).toBeDefined();
    expect(tabOf({ name: 'Projects' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull();
  });

  it('shows the Models body on the Models tab', async () => {
    open({ tab: 'models' });
    render(<Harness />);

    expect(await screen.findByRole('region', { name: 'Providers' }, WAIT)).toBeDefined();
    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
    expect(tabOf({ name: 'Models' }).getAttribute('aria-selected')).toBe('true');
  });

  it('keeps the tab in the address when the tab changes', async () => {
    open({ tab: null });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Models' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'models',
      section: null,
    });
    expect(await screen.findByRole('region', { name: 'Providers' }, WAIT)).toBeDefined();

    fireEvent.click(tabOf({ name: 'Projects' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'projects',
      section: null,
    });
  });

  it('falls back to Overview for a tab it does not know', async () => {
    render(
      <WorkspacePage
        workspace={workspace}
        tab="unknown"
        section={null}
        onClose={() => undefined}
      />,
    );

    expect(await screen.findByRole('button', { name: 'Edit details' }, WAIT)).toBeDefined();
    expect(tabOf({ name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
  });

  it('leaves the details line out when the workspace has none', async () => {
    open({ tab: 'overview' });
    render(<Harness />);

    await screen.findByRole('button', { name: 'Edit details' }, WAIT);
    expect(screen.queryByText(/A client|A team|Just you/)).toBeNull();
  });
});
