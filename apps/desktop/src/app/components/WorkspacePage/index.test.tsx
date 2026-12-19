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
      row={studio.row ?? null}
      flow={studio.flow ?? null}
      onClose={() => undefined}
    />
  );
};

const open = ({ tab }: { readonly tab: 'projects' | 'rules' | 'models' | null }): void => {
  useAppStore.getState().navigate({ studio: { kind: 'workspace', tab, section: null } });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: WORKSPACE_ID });
});

afterEach(() => {
  cleanup();
});

describe('the Workspace page', () => {
  it('names the workspace in the head and lists its tabs', async () => {
    open({ tab: null });
    render(<Harness />);

    expect(await screen.findByRole('heading', { name: 'Harborline' }, WAIT)).toBeDefined();
    const tabs = within(screen.getByRole('tablist', { name: 'Workspace sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(['Projects', 'Rules', 'Models']);
  });

  it('opens on Projects when the address names no tab', async () => {
    open({ tab: null });
    render(<Harness />);

    expect(await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT)).toBeDefined();
    expect(screen.getByRole('tab', { name: 'Projects' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('shows the Models body on the Models tab', async () => {
    open({ tab: 'models' });
    render(<Harness />);

    expect(await screen.findByRole('region', { name: 'Providers' }, WAIT)).toBeDefined();
    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Models' }).getAttribute('aria-selected')).toBe('true');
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

    fireEvent.click(screen.getByRole('tab', { name: 'Projects' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'projects',
      section: null,
    });
  });

  it('opens the restore flow from the header and keeps it in the address', async () => {
    open({ tab: 'projects' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Restore all pages' }, WAIT));

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'workspace', flow: 'restore' });
  });

  it('opens the copy flow from the header once another workspace exists', async () => {
    const other = buildStoryWorkspace({
      id: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
      name: 'Northwind',
      slug: 'northwind',
    });
    useAppStore.setState({ workspaces: [workspace, other] });
    open({ tab: 'projects' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Copy all pages…' }, WAIT));

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'workspace', flow: 'copy' });
  });

  it('turns Copy all pages off while there is no other workspace', async () => {
    open({ tab: 'projects' });
    render(<Harness />);

    const copy = await screen.findByRole('button', { name: 'Copy all pages…' }, WAIT);

    expect(copy.hasAttribute('disabled')).toBe(true);
  });

  it('falls back to Projects for a tab it does not know', async () => {
    render(
      <WorkspacePage
        workspace={workspace}
        tab="unknown"
        section={null}
        row={null}
        flow={null}
        onClose={() => undefined}
      />,
    );

    expect(await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT)).toBeDefined();
  });
});
