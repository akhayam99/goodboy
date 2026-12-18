import { selectIsAskOpen } from '../../../../store/slices/ask/selectIsAskOpen';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { ArtifactId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { OpenDrawer } from '../../../../store/slices/drawer/state';
import { brandedId } from '../../../history/testing/brandedId';
import { tooltipTextOf } from '../../../../__tests__/helpers/tooltip';
import { SESSION, WORKSPACE, sessionFixture } from '../../../../__tests__/helpers/actionFixtures';
import {
  SESSION_ID,
  seedActivityRunScene,
} from '../../../../app/components/MockScene/scenes/activityRunSeed';
import { createPublishSessionCounts } from '../../../../store/slices/monitoring/publishSessionCounts';
import { SessionTools } from '.';
import { RAIL_TOOLS } from './sessionTools';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedActivityRunScene();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type ToolName = 'terminal' | 'browser' | 'ask' | 'monitoring' | 'assistant';

const toggle = (name: ToolName) => screen.getByTestId(`pane-toggle-${name}`);

const RAIL_TEXT = 'TerminalBrowserMonitoringAskGoodboy';
const RAIL_TEXT_NO_SESSION = 'TerminalBrowserMonitoringGoodboy';

const drawerKind = () => useAppStore.getState().drawer?.kind ?? null;

const TERMINAL: OpenDrawer = {
  kind: 'terminal',
  sessionId: SESSION_ID,
  payload: { terminalId: brandedId<TerminalTabId>({ value: `${SESSION_ID}::t1` }) },
};

const BROWSER: OpenDrawer = { kind: 'browser', sessionId: SESSION_ID, payload: null };

const stateOf = (name: ToolName) =>
  toggle(name).closest('[data-slot="session-tool"]')?.getAttribute('data-state');

type ProcessParams = {
  readonly pid: number;
  readonly cwd: string;
  readonly cpu?: number;
};

const processOf = ({ pid, cwd, cpu = 1 }: ProcessParams) => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd,
  startedAt: 1,
  birthId: 'b',
  cpuPercent: cpu,
  cpuInstantPercent: cpu,
  rssBytes: 100,
  uid: 501,
  argsMasked: 'node server.js',
});

const publishCounts = (): void =>
  createPublishSessionCounts({ set: useAppStore.setState, get: useAppStore.getState })();

const worktreeOf = (): string =>
  useAppStore.getState().sessionProjectMounts[SESSION_ID]?.[0]?.worktreePath ?? '';

describe('SessionTools', () => {
  it('holds the five tools as labelled buttons in a horizontal toolbar with no heading', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    const toolbar = screen.getByRole('toolbar', { name: 'Tools' });
    expect(toolbar.getAttribute('aria-orientation')).toBe('horizontal');
    const buttons = within(toolbar).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label')?.split(',')[0])).toEqual([
      'Terminal',
      'Browser',
      'Monitoring',
      'Ask',
      'Goodboy',
    ]);
    expect(buttons.every((button) => button.querySelector('svg') !== null)).toBe(true);
    expect(within(toolbar).queryByRole('separator')).toBeNull();
    expect(toolbar.firstElementChild?.getAttribute('data-slot')).toBe('session-tool');
    expect(toolbar.textContent).toBe(RAIL_TEXT);
  });

  it('swaps Ask for Goodboy outside a session, every tool ready', () => {
    render(<SessionTools sessionId={null} />);
    const toolbar = screen.getByRole('toolbar', { name: 'Tools' });
    expect(
      within(toolbar)
        .getAllByRole('button')
        .map((button) => button.getAttribute('data-testid')),
    ).toEqual([
      'pane-toggle-terminal',
      'pane-toggle-browser',
      'pane-toggle-monitoring',
      'pane-toggle-assistant',
    ]);
    expect(screen.queryByTestId('pane-toggle-ask')).toBeNull();
    expect(toggle('monitoring').getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(toggle('assistant'));
    expect(useAppStore.getState().drawer).toMatchObject({ kind: 'assistant', sessionId: null });
  });

  it('opens Monitoring with no session and closes it on a second press', () => {
    render(<SessionTools sessionId={null} />);

    fireEvent.click(toggle('monitoring'));
    expect(useAppStore.getState().drawer).toMatchObject({ kind: 'monitoring', sessionId: null });

    fireEvent.click(toggle('monitoring'));
    expect(drawerKind()).toBeNull();
  });

  it('opens the Ask panel of its session in the dock, lights the door, and closes it on a second press', () => {
    render(<SessionTools sessionId={SESSION_ID} />);

    fireEvent.click(toggle('ask'));
    expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: SESSION_ID })).toBe(true);
    expect(drawerKind()).toBe('ask');
    expect(stateOf('ask')).toBe('pressed');

    fireEvent.click(toggle('ask'));
    expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: SESSION_ID })).toBe(false);
    expect(stateOf('ask')).toBe('rest');
  });

  it('opens Monitor as a window panel, beside the session and outside it, and closes it', () => {
    render(<SessionTools sessionId={null} />);

    fireEvent.click(toggle('monitoring'));
    expect(useAppStore.getState().drawer).toEqual({
      kind: 'monitoring',
      sessionId: null,
      payload: null,
    });
    expect(stateOf('monitoring')).toBe('pressed');

    fireEvent.click(toggle('monitoring'));
    expect(drawerKind()).toBeNull();
  });

  it('numbers Monitor with the rows its pane lists for this session, ports elsewhere left out', async () => {
    const worktree = worktreeOf();
    useAppStore.setState({
      monitorSnapshot: {
        listeners: [
          { port: 9000, address: '127.0.0.1', protocol: 'tcp', pid: 77 },
          { port: 4300, address: '127.0.0.1', protocol: 'tcp', pid: 78 },
          { port: 5432, address: '127.0.0.1', protocol: 'tcp', pid: 90 },
        ],
        processes: [
          processOf({ pid: 77, cwd: `${worktree}/api` }),
          processOf({ pid: 78, cwd: `${worktree}/web` }),
          processOf({ pid: 90, cwd: '/mock/northwind/elsewhere' }),
        ],
        takenAt: 1,
        isPlatformSupported: true,
      },
      monitorPinned: [
        { port: 9000, description: 'Mock API' },
        { port: 5173, description: 'Vite' },
      ],
    });
    publishCounts();
    render(<SessionTools sessionId={SESSION_ID} />);

    await screen.findByTestId('tool-count');
    const badge = toggle('monitoring').querySelector('[data-testid="tool-count"]');
    expect(badge?.textContent).toBe('2');
    expect(badge?.getAttribute('data-count-badge')).toBe('warning');
    expect(toggle('monitoring').getAttribute('aria-label')).toBe(
      'Monitoring, 2 running, pinned port :5173 is down',
    );
    expect(screen.queryAllByTestId('tool-count')).toHaveLength(1);
  });

  it('draws no number on Monitor when ports are open elsewhere and none belongs here', async () => {
    useAppStore.setState({
      monitorSnapshot: {
        listeners: [
          { port: 5432, address: '127.0.0.1', protocol: 'tcp', pid: 90 },
          { port: 5433, address: '127.0.0.1', protocol: 'tcp', pid: 91 },
        ],
        processes: [
          processOf({ pid: 90, cwd: '/mock/northwind/elsewhere' }),
          processOf({ pid: 91, cwd: '/mock/northwind/elsewhere' }),
        ],
        takenAt: 1,
        isPlatformSupported: true,
      },
    });
    publishCounts();
    render(<SessionTools sessionId={SESSION_ID} />);

    expect(screen.queryByTestId('tool-count')).toBeNull();
    expect(toggle('monitoring').getAttribute('aria-label')).toBe('Monitoring');
  });

  it('warns on Monitor and says why when a process stayed hot', async () => {
    useAppStore.setState({
      monitorSnapshot: {
        listeners: [{ port: 9000, address: '127.0.0.1', protocol: 'tcp', pid: 77 }],
        processes: [processOf({ pid: 77, cwd: `${worktreeOf()}/api`, cpu: 90 })],
        takenAt: 1,
        isPlatformSupported: true,
      },
      monitorPinned: [{ port: 9000, description: 'Mock API' }],
      monitorHotStreaks: { '77:b': 36 },
    });
    publishCounts();
    render(<SessionTools sessionId={SESSION_ID} />);

    await screen.findByTestId('tool-count');
    const badge = toggle('monitoring').querySelector('[data-testid="tool-count"]');
    expect(badge?.getAttribute('data-count-badge')).toBe('warning');
    expect(toggle('monitoring').getAttribute('aria-label')).toBe(
      'Monitoring, 1 running, 1 process is running hot',
    );
  });

  it('keeps the warning on Monitor when a pinned port is down and no port is in use', () => {
    useAppStore.setState({
      monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
      monitorPinned: [{ port: 5173, description: 'Vite' }],
    });
    render(<SessionTools sessionId={null} />);

    const button = toggle('monitoring');
    expect(button.querySelector('[data-testid="tool-count"]')).toBeNull();
    expect(button.querySelector('[data-testid="tool-warning"]')?.getAttribute('data-tone')).toBe(
      'warning',
    );
    expect(toggle('monitoring').getAttribute('aria-label')).toBe(
      'Monitoring, pinned port :5173 is down',
    );
    expect(screen.queryAllByTestId('tool-warning')).toHaveLength(1);
  });

  it('draws no number on Monitor before the first port snapshot', () => {
    render(<SessionTools sessionId={null} />);

    expect(screen.queryByTestId('tool-count')).toBeNull();
    expect(toggle('monitoring').getAttribute('aria-label')).toBe('Monitoring');
  });

  it('lays every tool in one row: icon, then caption, then count', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    const tools = Array.from(document.querySelectorAll('[data-slot="session-tool"]'));
    expect(tools).toHaveLength(RAIL_TOOLS.length);
    for (const tool of tools) {
      const button = tool.querySelector('button');
      expect(
        Array.from(button?.children ?? []).map((child) => child.getAttribute('data-slot')),
      ).toEqual(['tool-icon', 'tool-caption']);
    }
  });

  it('fills the pressed tool as a quiet tile with no border', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    act(() => {
      useAppStore.setState({ drawer: BROWSER });
    });
    const classes = toggle('browser').className.split(' ');
    expect(classes).toContain('aria-pressed:bg-selected');
    expect(classes.some((name) => name.startsWith('aria-pressed:border'))).toBe(false);
  });

  it('keeps each tool on its pane id and chord', () => {
    expect(RAIL_TOOLS.map((tool) => [tool.pane, tool.shortcut])).toEqual([
      ['terminal', 'terminal.studio'],
      ['browser', 'browser.address'],
      ['monitoring', undefined],
      ['ask', 'ask.open'],
      ['assistant', 'assistant.open'],
    ]);
  });

  it('says in each tooltip what the tool is for', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    for (const tool of RAIL_TOOLS) {
      expect(tool.meaning.length).toBeGreaterThan(0);
      const text = tooltipTextOf({ element: screen.getByTestId(`pane-toggle-${tool.pane}`) });
      expect(text).toContain(tool.meaning);
    }
  });

  it('names each icon with its label and chord in the tooltip', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    for (const tool of RAIL_TOOLS) {
      const text = tooltipTextOf({ element: screen.getByTestId(`pane-toggle-${tool.pane}`) });
      expect(text).toContain(tool.label);
      if (tool.shortcut !== undefined) {
        expect(text).toContain(shortcutGlyphs(tool.shortcut));
      }
    }
  });

  it('names every tool beside its icon', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    const captions = RAIL_TOOLS.map((tool) =>
      screen.getByTestId(`pane-toggle-${tool.pane}`).querySelector('[data-slot="tool-caption"]'),
    );
    expect(captions.map((caption) => caption?.textContent)).toEqual(
      RAIL_TOOLS.map((tool) => tool.label),
    );
  });

  it('keeps the name of every tool in its tooltip when the caption collapses', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    for (const tool of RAIL_TOOLS) {
      const text = tooltipTextOf({ element: screen.getByTestId(`pane-toggle-${tool.pane}`) });
      expect(text).toContain(tool.label);
    }
  });

  it('keeps one tab stop and moves it with the arrow keys, Home and End', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    const toolbar = screen.getByRole('toolbar', { name: 'Tools' });
    const buttons = within(toolbar).getAllByRole('button');
    expect(buttons.map((button) => button.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    act(() => {
      buttons[0]?.focus();
    });
    fireEvent.keyDown(toolbar, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(buttons[1]);
    fireEvent.keyDown(toolbar, { key: 'End' });
    expect(document.activeElement).toBe(buttons[4]);
    fireEvent.keyDown(toolbar, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(buttons[0]);
    fireEvent.keyDown(toolbar, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(buttons[4]);
    expect(buttons.map((button) => button.tabIndex)).toEqual([-1, -1, -1, -1, 0]);
  });

  it('presses the tool in the slot and closes it when pressed again', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    act(() => {
      useAppStore.setState({ drawer: TERMINAL });
    });
    expect(stateOf('terminal')).toBe('pressed');
    expect(toggle('terminal').getAttribute('aria-pressed')).toBe('true');
    expect(toggle('terminal').getAttribute('data-icon-tone')).not.toBeNull();
    expect(stateOf('browser')).toBe('rest');
    fireEvent.click(toggle('terminal'));
    expect(drawerKind()).toBeNull();
  });

  it('rests every tool until one holds the slot or waits behind it', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    const states = Array.from(document.querySelectorAll('[data-slot="session-tool"]')).map((node) =>
      node.getAttribute('data-state'),
    );
    expect(states).toEqual(RAIL_TOOLS.map(() => 'rest'));
  });

  it('keeps the open tool pressed beside a reading panel and after it closes', () => {
    render(<SessionTools sessionId={SESSION_ID} />);
    const plan = {
      kind: 'artifact-document',
      sessionId: SESSION_ID,
      payload: { artifactId: brandedId<ArtifactId>({ value: 'plan-1' }), revision: null },
    } as const;
    act(() => {
      useAppStore.getState().openDrawer(TERMINAL);
      useAppStore.getState().toggleDrawer(plan);
    });
    expect(drawerKind()).toBe('artifact-document');
    expect(stateOf('terminal')).toBe('pressed');

    act(() => {
      useAppStore.getState().toggleDrawer(plan);
    });

    expect(drawerKind()).toBe('terminal');
    expect(stateOf('terminal')).toBe('pressed');
  });

  it('keeps focus on the same tool when the rail moves into a page and back', () => {
    const { rerender } = render(<SessionTools key="shell" sessionId={SESSION_ID} />);
    act(() => toggle('browser').focus());

    rerender(<SessionTools key="page" sessionId={null} />);
    expect(document.activeElement).toBe(toggle('browser'));
    expect(toggle('browser').tabIndex).toBe(0);

    rerender(<SessionTools key="shell-again" sessionId={SESSION_ID} />);
    expect(document.activeElement).toBe(toggle('browser'));
    expect(toggle('terminal').tabIndex).toBe(-1);
  });

  it('names the running terminals on Terminal and draws no number at rest', () => {
    useAppStore.setState({
      terminalTabs: {
        [SESSION_ID]: [
          {
            id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::t1` }),
            owner: { kind: 'session', sessionId: SESSION_ID },
            title: 'pnpm dev',
            cwd: null,
            status: 'running',
            createdAt: 1,
          },
          {
            id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::t2` }),
            owner: { kind: 'session', sessionId: SESSION_ID },
            title: 'shell',
            cwd: null,
            status: 'running',
            createdAt: 2,
          },
        ],
      },
    });
    render(<SessionTools sessionId={null} />);

    expect(toggle('terminal').getAttribute('aria-label')).toBe('Terminal, 2 running');
    expect(tooltipTextOf({ element: toggle('terminal') })).toContain('2 running');
    const glyph = toggle('terminal').querySelector('[data-slot="tool-glyph"]');
    expect(glyph?.className.split(' ')).toEqual(
      expect.arrayContaining(['absolute', 'left-1/2', 'top-1/2', 'size-4']),
    );
    expect(glyph?.childElementCount).toBe(0);
    expect(toggle('terminal').querySelector('[data-testid="tool-count"]')).toBeNull();
  });

  it('names the open browser tabs on Browser and draws no number at rest', () => {
    const titles = ['Harborline', 'Northwind', 'Acme', 'Cascadia'];
    useAppStore.setState({
      currentWorkspaceId: WORKSPACE,
      sessions: [sessionFixture()],
      browserTabCounts: { [WORKSPACE]: titles.length },
      browserSessionTabs: {
        [SESSION]: titles.map((title, position) => ({
          id: `tab-${position}`,
          sessionId: SESSION,
          projectId: null,
          url: `https://${title.toLowerCase()}.test`,
          title,
          position,
          createdAt: position,
          updatedAt: position,
        })),
      },
    });
    render(<SessionTools sessionId={null} />);

    expect(toggle('browser').getAttribute('aria-label')).toBe('Browser, 4 tabs');
    expect(tooltipTextOf({ element: toggle('browser') })).toContain('4 tabs');
    expect(toggle('browser').querySelector('[data-slot="tool-glyph"]')?.childElementCount).toBe(0);
  });

  it.each([
    { rows: 'not loaded', browserTabCounts: {} },
    { rows: 'empty', browserTabCounts: { [WORKSPACE]: 0 } },
  ] as const)(
    'names Browser alone and draws nothing on it while its tab rows are $rows',
    ({ browserTabCounts }) => {
      useAppStore.setState({
        currentWorkspaceId: WORKSPACE,
        sessions: [sessionFixture()],
        browserTabCounts,
      });
      render(<SessionTools sessionId={null} />);

      expect(toggle('browser').getAttribute('aria-label')).toBe('Browser');
      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.getByRole('toolbar', { name: 'Tools' }).textContent).toBe(RAIL_TEXT_NO_SESSION);
    },
  );
});
