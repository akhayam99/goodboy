// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { brandId, type IsoDateTime, type Workspace, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { OpenWorkspaceResult } from '../../../../store/slices/presence/openWorkspace';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { ToastProvider } from '../../../../shared/components/Toast';
import { WorkspaceSwitcher } from './index';

type NamedParams = {
  readonly name: string;
  readonly day?: number;
};

const workspaceOf = ({ name, day = 1 }: NamedParams): Workspace => ({
  ...buildStoryWorkspace({
    id: brandId<WorkspaceId>({ value: `ws-${name}` }),
    name,
    slug: name.toLowerCase(),
  }),
  lastAccessedAt: brandId<IsoDateTime>({
    value: `2026-11-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  }),
});

const HARBORLINE = workspaceOf({ name: 'Harborline', day: 28 });
const NORTHWIND = workspaceOf({ name: 'Northwind', day: 20 });
const ACME = workspaceOf({ name: 'Acme', day: 10 });
const CASCADIA = workspaceOf({ name: 'Cascadia', day: 2 });

let useAppStore: StoryStore;
let openWorkspace = vi.fn<() => Promise<OpenWorkspaceResult>>();
let switchWorkspaceHere = vi.fn(async () => undefined);
let reconnectWorkspaceById = vi.fn(async () => undefined);

type SeedParams = {
  readonly workspaces?: ReadonlyArray<Workspace>;
  readonly disconnected?: ReadonlyArray<Workspace>;
};

const seed = ({
  workspaces = [HARBORLINE, NORTHWIND, ACME],
  disconnected = [],
}: SeedParams = {}): void => {
  act(() => {
    useAppStore.setState({
      workspaces,
      disconnectedWorkspaces: disconnected,
      currentWorkspaceId: HARBORLINE.id,
      loadDisconnectedWorkspaces: async () => undefined,
      openWorkspace,
      switchWorkspaceHere,
      reconnectWorkspaceById,
    });
  });
};

const mount = () => {
  const onClose = vi.fn();
  render(
    <ToastProvider>
      <WorkspaceSwitcher onClose={onClose} />
    </ToastProvider>,
  );
  return onClose;
};

const twelve = (): ReadonlyArray<Workspace> => [
  HARBORLINE,
  ...Array.from({ length: 11 }, (_, index) =>
    workspaceOf({ name: `Acme${index + 1}`, day: 27 - index }),
  ),
];

const focused = (): string | null | undefined => document.activeElement?.getAttribute('aria-label');

const rowNames = (): ReadonlyArray<string | null> =>
  Array.from(document.querySelectorAll('[data-workspace-row]'), (row) =>
    row.getAttribute('data-workspace-row'),
  );

const fieldBox = (): HTMLElement | null =>
  screen.getByRole('searchbox', { name: 'Search workspaces' }).closest('.sr-only');

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  openWorkspace = vi.fn(async () => ({ kind: 'opened' as const }));
  switchWorkspaceHere = vi.fn(async () => undefined);
  reconnectWorkspaceById = vi.fn(async () => undefined);
});

afterEach(cleanup);

describe('what the workspace popover holds', () => {
  it('holds workspaces only: this one, the others by last use, the disconnected, and two actions', () => {
    seed({ disconnected: [CASCADIA] });
    mount();

    screen.getByRole('button', { name: 'Harborline, the workspace you are in' });
    expect(rowNames()).toEqual(['Northwind', 'Acme', 'Cascadia']);
    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names.slice(-2)).toEqual(['New workspace', 'Workspace settings']);
    for (const gone of ['Home', 'Impact', 'Add project', 'Manage folders', 'Projects', 'Pull']) {
      expect(screen.queryByText(gone)).toBeNull();
    }
  });

  it('works with this workspace alone', () => {
    seed({ workspaces: [HARBORLINE] });
    const onClose = mount();

    expect(rowNames()).toEqual([]);
    expect(focused()).toBe('Harborline, the workspace you are in');
    fireEvent.click(screen.getByRole('button', { name: 'Harborline, the workspace you are in' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(openWorkspace).not.toHaveBeenCalled();
  });

  it('opens New workspace and Workspace settings, and closes', () => {
    seed();
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));
    const onClose = mount();

    fireEvent.click(screen.getByRole('button', { name: 'New workspace' }));
    expect(navigate).toHaveBeenLastCalledWith({ studio: { kind: 'addWorkspace' } });
    fireEvent.click(screen.getByRole('button', { name: 'Workspace settings' }));
    expect(navigate).toHaveBeenLastCalledWith({
      studio: { kind: 'workspace', tab: 'overview', section: null },
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('reconnects a disconnected workspace in place', async () => {
    seed({ disconnected: [CASCADIA] });
    const onClose = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Reconnect Cascadia' }));

    await waitFor(() => expect(reconnectWorkspaceById).toHaveBeenCalledWith(CASCADIA.id));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps a very long name whole for the tooltip and the screen reader', () => {
    const long = workspaceOf({ name: 'northwind_internal_tools_and_everything_else_2026', day: 9 });
    seed({ workspaces: [HARBORLINE, long] });
    mount();

    const row = screen.getByRole('button', { name: `Switch to ${long.name}` });
    expect(row.querySelector('[data-truncated-text]')?.textContent).toBe(long.name);
  });
});

describe('what waits in the other workspaces', () => {
  it('says what waits in words, with the yellow dot, and says the number to a screen reader', () => {
    seed();
    act(() => {
      useAppStore.setState({
        attentionFromDatabase: {
          [NORTHWIND.id]: {
            count: 2,
            tone: 'danger',
            reasonWords: ['1 question for you', 'Checks failing'],
          },
        },
      });
    });
    mount();

    const row = screen.getByRole('button', {
      name: 'Switch to Northwind, 2 sessions need you: 1 question for you, Checks failing',
    });
    expect(row.textContent).toContain('1 question for you, Checks failing');
    expect(row.querySelector('[data-workspace-wait]')?.getAttribute('data-workspace-wait')).toBe(
      'warning',
    );
    screen.getByRole('button', { name: 'Switch to Acme' });
  });

  it('says a workspace is in another window, also when something waits there', () => {
    seed();
    act(() => {
      useAppStore.setState({
        windowPresence: { 'win-acme': ACME.id, 'win-northwind': NORTHWIND.id },
        attentionFromWindows: {
          [NORTHWIND.id]: { count: 1, tone: 'warning', reasonWords: ['1 question for you'] },
        },
      });
    });
    mount();

    screen.getByRole('button', { name: 'Switch to Acme, in another window' });
    screen.getByRole('button', {
      name: 'Switch to Northwind, 1 session needs you: 1 question for you, in another window',
    });
  });

  it('says there is new activity when nothing waits', () => {
    seed();
    act(() => useAppStore.setState({ unreadWorkspaceIds: new Set([ACME.id]) }));
    mount();

    screen.getByRole('button', { name: 'Switch to Acme, new activity' });
  });
});

describe('opening another workspace', () => {
  it('switches with one click and closes', async () => {
    seed();
    const onClose = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Northwind' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(openWorkspace).toHaveBeenCalledWith({ id: NORTHWIND.id, title: 'Northwind' });
  });

  it('opens one in a new window from its row and from the row menu key', async () => {
    seed();
    const onClose = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Open Acme in a new window' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(openWorkspace).toHaveBeenCalledWith({
      id: ACME.id,
      title: 'Acme',
      target: 'new-window',
    });
  });

  it('shows the key of each row, most recent first', () => {
    seed();
    mount();

    const keys = Array.from(
      document.querySelectorAll('[data-workspace-row] kbd'),
      (key) => key.textContent,
    );
    expect(keys).toEqual([shortcutGlyphs('workspace.1'), shortcutGlyphs('workspace.2')]);
  });

  it('asks first while agents are at work, and Escape goes back to the row', async () => {
    openWorkspace = vi.fn(async () => ({ kind: 'needs-confirm' as const, running: 3 }));
    seed();
    const onClose = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Northwind' }));
    await screen.findByText('Agents are at work in 3 sessions of Harborline.');
    expect(document.activeElement?.textContent).toBe('Open in a new window');
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByText(/Agents are at work/)).toBeNull());
    expect(focused()).toBe('Switch to Northwind');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the agents going in a new window, or stops them and switches', async () => {
    openWorkspace = vi.fn(async () => ({ kind: 'needs-confirm' as const, running: 1 }));
    seed();
    const onClose = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Northwind' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Open in a new window' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(openWorkspace).toHaveBeenLastCalledWith({
      id: NORTHWIND.id,
      title: 'Northwind',
      target: 'new-window',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Stop them and switch' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    expect(switchWorkspaceHere).toHaveBeenCalledWith({ id: NORTHWIND.id, title: 'Northwind' });
  });
});

describe('the keys of the popover', () => {
  it('starts on the workspace used last, and the arrows, Home and End move through every row', async () => {
    const user = userEvent.setup();
    seed({ disconnected: [CASCADIA] });
    mount();

    expect(focused()).toBe('Switch to Northwind');
    await user.keyboard('{ArrowDown}');
    expect(focused()).toBe('Switch to Acme');
    await user.keyboard('{ArrowDown}');
    expect(focused()).toBe('Reconnect Cascadia');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement?.textContent).toBe('New workspace');
    await user.keyboard('{End}');
    expect(document.activeElement?.textContent).toBe('Workspace settings');
    await user.keyboard('{Home}');
    expect(focused()).toBe('Harborline, the workspace you are in');
  });

  it('opens with Enter, and in a new window with the submit chord', async () => {
    const user = userEvent.setup();
    seed();
    const onClose = mount();

    await user.keyboard('{Enter}');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(openWorkspace).toHaveBeenLastCalledWith({ id: NORTHWIND.id, title: 'Northwind' });

    await user.keyboard('{Meta>}{Enter}{/Meta}');
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    expect(openWorkspace).toHaveBeenCalledTimes(2);
    expect(openWorkspace).toHaveBeenLastCalledWith({
      id: NORTHWIND.id,
      title: 'Northwind',
      target: 'new-window',
    });
  });

  it('shows no field below seven workspaces, and typing finds one all the same', async () => {
    const user = userEvent.setup();
    seed();
    const onClose = mount();
    expect(fieldBox()).not.toBeNull();

    await user.keyboard('acm');

    expect(fieldBox()).toBeNull();
    expect(rowNames()).toEqual(['Acme']);
    expect(screen.getByRole('status').textContent).toBe('1 workspace found. Enter opens Acme.');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(openWorkspace).toHaveBeenLastCalledWith({ id: ACME.id, title: 'Acme' });
  });

  it('shows the field from seven workspaces up, with the focus in it', async () => {
    const user = userEvent.setup();
    seed({ workspaces: twelve() });
    mount();

    expect(fieldBox()).toBeNull();
    expect(focused()).toBe('Search workspaces');
    expect(rowNames()).toHaveLength(11);
    await user.keyboard('{ArrowDown}');
    expect(focused()).toBe('Switch to Acme2');
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(focused()).toBe('Search workspaces');
  });

  it('finds a disconnected workspace too, and says when nothing matches', async () => {
    const user = userEvent.setup();
    seed({ disconnected: [CASCADIA] });
    mount();

    await user.keyboard('casc');
    expect(rowNames()).toEqual(['Cascadia']);
    await user.keyboard('zzz');
    screen.getByText('No other workspaces match', { selector: ':not([role="status"])' });
  });
});
