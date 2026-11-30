import { selectIsAskOpen } from '../../../store/slices/ask/selectIsAskOpen';
import { expect } from 'vitest';
import { StrictMode } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { clearMocks } from '@tauri-apps/api/mocks';
import { ErrorBoundary } from '@goodboy/ui';
import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type IsoDateTime,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type ChatId,
  type ChatMessageId,
  type ProviderRunId,
  type SessionId,
  type StarredIssue,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { shortcutGlyphs, type ShortcutId } from '../../../shared/keyboard/registry';
import { SETTING_LINKS_OPEN } from '../../../shared/lib/linksOpenSetting';
import { agentPlace, sessionPlace } from '../../../store';
import type { BrowserTab } from '../../../store/slices/browser/types';
import { selectOpenDrawer } from '../../../store/slices/drawer/selectOpenDrawer';
import { currentStack } from '../../../store/slices/navigation/currentStack';
import { locationKey } from '../../../store/slices/navigation/locationKey';
import { PLACE_ROWS } from '../../../store/slices/navigation/placeRows';
import { App } from '../../../App';
import { seedActivityRunScene } from '../../../app/components/MockScene/scenes/activityRunSeed';
import { seedResolveScene } from '../../../app/components/MockScene/scenes/resolveSeed';
import { sceneClock } from '../../../app/components/MockScene/sceneClock';
import { brandedId } from '../../../features/history/testing/brandedId';
import { pressShortcut } from '../../helpers/pressKey';
import { openQuestionFor } from '../../../features/workspace/testing/sessionColumn';
import { menuHandlers, reloads, spawnedWindows, worldDatabase, zoomFactors } from './keys.effects';
import {
  type BridgeArgs,
  type Ctx,
  type Row,
  bridge,
  both,
  branchTab,
  changesTab,
  clickButton,
  heading,
  lens,
  pane,
  openCrumb,
  openPalette,
  sessionLevel,
  settle,
  useAppStore,
  visible,
  findSection,
  WAIT,
  terminalDocked,
} from './harness';

const LATEST_ACTIVITY = sceneClock({ anchor: '2099-01-01T00:00:00.000Z' }).iso({
  at: '2099-01-01T00:00:00.000Z',
});

const ANCHOR = /^Search or run \(/;

const undoRuns: Array<number> = [];

const undoPrevented: Array<boolean> = [];

const upIndexes: Array<number> = [];

const askStops: Array<SessionId> = [];

const ARTIFACT_IN_LIST = brandId<ArtifactId>({ value: 'artifact-settlement-plan' });

const focusAnchor = async (): Promise<HTMLElement> => {
  const anchor = await screen.findByRole('button', { name: ANCHOR });
  anchor.focus();
  expect(document.activeElement).toBe(anchor);
  return anchor;
};

const pressed = async (id: ShortcutId, target?: Element): Promise<void> => {
  pressShortcut({ id, ...(target !== undefined && { target }) });
  await settle();
};

const hydrateBranches = (): void => {
  const state = useAppStore.getState();
  useAppStore.setState({
    sessionBranches: {
      ...state.sessionBranches,
      ...Object.fromEntries(
        Object.entries(state.sessionProjectMounts).flatMap(([sessionId, mounts]) => {
          const branch = mounts[0]?.branch;
          return branch === undefined || branch === null ? [] : [[sessionId, branch]];
        }),
      ),
    },
  });
};

const press = (id: ShortcutId) => async (): Promise<void> => {
  hydrateBranches();
  await focusAnchor();
  await pressed(id);
};

const browserTabOf = (ctx: Ctx, id: string, title: string): BrowserTab => ({
  id,
  sessionId: ctx.sessionId,
  projectId: null,
  url: `https://acme.example/${id}`,
  title,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const openBrowserOnTabs = async (ctx: Ctx): Promise<void> => {
  useAppStore.getState().openDrawer({ kind: 'browser', sessionId: ctx.sessionId, payload: null });
  await screen.findByRole('combobox', { name: 'Address or search' });
  useAppStore.setState({
    browserSessionTabs: {
      ...useAppStore.getState().browserSessionTabs,
      [ctx.sessionId]: [
        browserTabOf(ctx, 'tab-checkout', 'Checkout'),
        browserTabOf(ctx, 'tab-docs', 'Docs'),
      ],
    },
    browserActiveTab: {
      ...useAppStore.getState().browserActiveTab,
      [ctx.sessionId]: 'tab-checkout',
    },
  });
  await screen.findByRole('button', { name: 'Edit address, Checkout, acme.example' });
};

const openTerminalPage = async (): Promise<void> => {
  await focusAnchor();
  useAppStore.getState().openStudio({
    studio: { kind: 'terminal', terminalId: null, sessionId: null },
  });
  await settle();
};

type MenuItemParams = {
  readonly id: string;
};

const pickMenuItem = async ({ id }: MenuItemParams): Promise<void> => {
  await waitFor(() => expect(menuHandlers).toHaveLength(1));
  for (const handler of [...menuHandlers]) {
    handler({ payload: { id } });
  }
  await settle();
};

const keyRow = (row: {
  readonly id: ShortcutId;
  readonly also?: ReadonlyArray<ShortcutId>;
  readonly note?: string;
  readonly seed?: Row['seed'];
  readonly open: Row['open'];
  readonly lands: Row['lands'];
}): Row => ({
  name: `key ${row.id} (${shortcutGlyphs(row.id)})${row.note === undefined ? '' : `, ${row.note}`}`,
  covers: [row.id, ...(row.also ?? [])].map((id) => `key:${id}`),
  ...(row.seed !== undefined && { seed: row.seed }),
  open: row.open,
  lands: row.lands,
});

const pressRow = (row: {
  readonly id: ShortcutId;
  readonly note?: string;
  readonly seed?: Row['seed'];
  readonly lands: Row['lands'];
}): Row => keyRow({ ...row, open: press(row.id) });

const tab = async (name: RegExp, isSelected = true): Promise<void> => {
  expect(await screen.findByRole('tab', { name, selected: isSelected })).toBeDefined();
};

type PlaceRowParams = {
  readonly key: string;
  readonly value: string;
};

const placeRowIs =
  ({ key, value }: PlaceRowParams) =>
  async (): Promise<void> => {
    await waitFor(() => {
      const stack = currentStack(useAppStore.getState());
      expect(stack.entries[stack.index]?.focus.returnRows?.[key]).toBe(value);
    });
  };

const contextTab = async (ctx: Ctx): Promise<void> => {
  await waitFor(() => expect(useAppStore.getState().appStudio).toBeNull());
  await lens('context')(ctx);
};

const WORKSPACE_NAMES = ['Northwind', 'Cascadia', 'Acme', 'Harborline Labs'] as const;

const seedWorkspaces = (): ReadonlyArray<Workspace> => {
  const state = useAppStore.getState();
  const current = state.workspaces[0];
  if (current === undefined) {
    throw new Error('the board seed has no workspace');
  }
  const others = WORKSPACE_NAMES.map((name, index): Workspace => ({
    ...current,
    id: brandId<WorkspaceId>({ value: `keys-workspace-${index}` }),
    name,
    lastAccessedAt: brandId<IsoDateTime>({ value: `2026-09-0${index + 1}T10:00:00.000Z` }),
  }));
  useAppStore.setState({ workspaces: [...state.workspaces, ...others] });
  return others;
};

const switcherRowOf = (id: ShortcutId): HTMLElement | null => {
  const glyph = shortcutGlyphs(id);
  const pill = Array.from(document.querySelectorAll('kbd')).find(
    (candidate) => candidate.textContent === glyph,
  );
  return pill?.closest<HTMLElement>('[data-workspace-row]') ?? null;
};

const DIGIT_IDS = [
  'workspace.1',
  'workspace.2',
  'workspace.3',
  'workspace.4',
  'workspace.5',
  'workspace.6',
  'workspace.7',
  'workspace.8',
  'workspace.9',
] as const satisfies ReadonlyArray<ShortcutId>;

const PLACE_IDS = [
  'place.1',
  'place.2',
  'place.3',
  'place.4',
  'place.5',
  'place.6',
  'place.7',
  'place.8',
  'place.9',
] as const satisfies ReadonlyArray<ShortcutId>;

export const KEY_ROWS: ReadonlyArray<Row> = [
  keyRow({
    id: 'app.undo',
    open: async (ctx) => {
      await openCrumb(/^Artifacts/);
      useAppStore.getState().undoable({
        message: 'Opened agents',
        undo: async () => {
          useAppStore.getState().setActiveLens(ctx.sessionId, null);
        },
      });
      await press('app.undo')();
    },
    lands: lens(null),
  }),
  pressRow({
    id: 'palette.open',
    lands: () => tab(/^Commands/),
  }),
  pressRow({
    id: 'capture.open',
    lands: () => visible('dialog', /^Jot a todo, note or reminder/),
  }),
  pressRow({
    id: 'search.open',
    lands: () => tab(/^Search/),
  }),
  keyRow({
    id: 'place.1',
    also: PLACE_IDS.slice(1),
    note: 'each digit opens the place in that rail position, on the terminal page without a tab too',
    open: async () => {
      await openTerminalPage();
      await screen.findByRole('heading', { name: 'No terminal yet' });
    },
    lands: async () => {
      const wanted = ['inbox', 'chat', 'calendar', 'workflow', 'impact', 'connections'] as const;
      for (const [index, kind] of wanted.entries()) {
        await pressed(requireValue({ value: PLACE_IDS[index + 2] }), document.body);
        await waitFor(() => expect(useAppStore.getState().appStudio?.kind).toBe(kind));
      }
      await pressed('place.1', document.body);
      await waitFor(() => expect(useAppStore.getState().appStudio).toBeNull());
      await pressed('place.9', document.body);
      await visible('navigation', 'Settings scopes');
    },
  }),
  pressRow({
    id: 'settings.open',
    lands: () => visible('navigation', 'Settings scopes'),
  }),
  pressRow({
    id: 'settings.shortcuts',
    lands: () => heading('Lists'),
  }),
  pressRow({
    id: 'report.open',
    lands: () => visible('dialog', /report|bug/i),
  }),
  keyRow({
    id: 'overlay.close',
    open: async () => {
      await press('report.open')();
      await visible('dialog', /report|bug/i);
      await pressed('overlay.close', document.body);
    },
    lands: async () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull()),
  }),
  keyRow({
    id: 'app.reload',
    note: 'reloads Goodboy, the window and all',
    open: async () => {
      reloads.length = 0;
      await press('app.reload')();
    },
    lands: async () => waitFor(() => expect(reloads).toHaveLength(1)),
  }),
  keyRow({
    id: 'zoom.in',
    open: async () => {
      zoomFactors.length = 0;
      await press('zoom.in')();
    },
    lands: async () => expect(zoomFactors.at(-1)).toBeCloseTo(1.1),
  }),
  keyRow({
    id: 'zoom.out',
    open: async () => {
      zoomFactors.length = 0;
      await press('zoom.out')();
    },
    lands: async () => expect(zoomFactors.at(-1)).toBeCloseTo(0.9),
  }),
  keyRow({
    id: 'zoom.reset',
    open: async () => {
      zoomFactors.length = 0;
      await press('zoom.in')();
      await press('zoom.reset')();
    },
    lands: async () => expect(zoomFactors.at(-1)).toBe(1),
  }),
  pressRow({
    id: 'workspace.switcher',
    lands: () => visible('searchbox', 'Search workspaces'),
  }),
  keyRow({
    id: 'workspace.1',
    also: DIGIT_IDS.slice(1),
    note: 'all nine digits open the workspace the switcher numbers',
    open: async () => {
      seedWorkspaces();
      spawnedWindows.length = 0;
      await press('workspace.switcher')();
    },
    lands: async () => {
      await visible('searchbox', 'Search workspaces');
      const wanted = ['Harborline Labs', 'Acme', 'Cascadia', 'Northwind'];
      for (const [index, name] of wanted.entries()) {
        const id = brandId<ShortcutId>({ value: requireValue({ value: DIGIT_IDS[index] }) });
        const row = switcherRowOf(id);
        expect(row?.textContent, `${shortcutGlyphs(id)} is printed on ${name}`).toContain(name);
        await pressed(id, document.body);
        const spawned = useAppStore
          .getState()
          .workspaces.find((workspace) => workspace.id === spawnedWindows.at(-1));
        expect(spawned?.name, `${shortcutGlyphs(id)} opens ${name}`).toBe(name);
      }
      expect(switcherRowOf(DIGIT_IDS[4])).toBeNull();
    },
  }),
  pressRow({
    id: 'sessions.toggle',
    lands: () => visible('dialog', 'Sessions'),
  }),
  keyRow({
    id: 'innerColumn.toggle',
    note: 'folds the chat list, the inner column of the Chat studio',
    open: async () => {
      await press('chat.new')();
      await screen.findByRole('complementary', { name: 'Chat list' }, WAIT);
      await press('innerColumn.toggle')();
    },
    lands: () => visible('button', 'Show chat list'),
  }),
  keyRow({
    id: 'chat.new',
    note: 'a new chat even with a last chat',
    open: async () => {
      const state = useAppStore.getState();
      const workspaceId = state.currentWorkspaceId;
      if (workspaceId === null) {
        throw new Error('The journey needs its workspace');
      }
      useAppStore.setState({
        lastChatByWorkspace: {
          ...state.lastChatByWorkspace,
          [workspaceId]: brandedId<ChatId>({ value: 'keys-last-chat' }),
        },
      });
      await press('chat.new')();
    },
    lands: async () => {
      await waitFor(() => {
        expect(useAppStore.getState().appStudio).toEqual({ kind: 'chat', chatId: null });
      });
    },
  }),
  pressRow({
    id: 'session.board',
    lands: () => heading('Board'),
  }),
  pressRow({
    id: 'terminal.studio',
    lands: async () => {
      await terminalDocked();
      expect(useAppStore.getState().drawer?.kind).toBe('terminal');
      expect(useAppStore.getState().appStudio).toBeNull();
    },
  }),
  keyRow({
    id: 'nav.back',
    open: async () => {
      await openCrumb(/^Artifacts/);
      await press('nav.back')();
    },
    lands: lens(null),
  }),
  keyRow({
    id: 'nav.forward',
    open: async () => {
      await openCrumb(/^Artifacts/);
      await press('nav.back')();
      await press('nav.forward')();
    },
    lands: lens('plans'),
  }),
  keyRow({
    id: 'nav.up',
    note: 'goes up to the parent and reuses the entry below when it is the parent',
    open: async (ctx) => {
      await openCrumb(/^Artifacts/);
      useAppStore.getState().navigate({
        to: sessionPlace({
          sessionId: ctx.sessionId,
          lens: 'plans',
          target: { kind: 'artifact', artifactId: ARTIFACT_IN_LIST },
        }),
      });
      await settle();
      upIndexes.push(currentStack(useAppStore.getState()).index);
      await press('nav.up')();
    },
    lands: async (ctx) => {
      await lens('plans')(ctx);
      expect(currentStack(useAppStore.getState()).index).toBe((upIndexes.at(-1) ?? 0) - 1);
    },
  }),
  keyRow({
    id: 'app.close',
    note: 'on a session tab with nothing left to close, closes the session to Home',
    open: async () => {
      await pressed('app.close', document.body);
    },
    lands: async () => {
      await heading('Home');
      expect(useAppStore.getState().currentSessionId).toBeNull();
    },
  }),
  keyRow({
    id: 'nav.up',
    note: 'on a session tab goes up to Home, as on the Overview',
    open: async () => {
      await openCrumb(/^Artifacts/);
      await press('nav.up')();
    },
    lands: () => heading('Home'),
  }),
  keyRow({
    id: 'nav.up',
    note: 'on the Overview goes up to Home',
    open: press('nav.up'),
    lands: () => heading('Home'),
  }),
  keyRow({
    id: 'nav.up',
    note: 'yields to a text field, where it moves the caret',
    open: async () => {
      await openCrumb(/^Artifacts/);
      const field = document.createElement('textarea');
      document.body.append(field);
      field.focus();
      await pressed('nav.up', field);
      field.remove();
    },
    lands: lens('plans'),
  }),
  keyRow({
    id: 'nav.crumbUp',
    note: 'goes one crumb up from an artifact, the place the head back button names',
    open: async (ctx) => {
      await openCrumb(/^Artifacts/);
      useAppStore.getState().navigate({
        to: sessionPlace({
          sessionId: ctx.sessionId,
          lens: 'plans',
          target: { kind: 'artifact', artifactId: ARTIFACT_IN_LIST },
        }),
      });
      await settle();
      await pressed('nav.crumbUp', document.body);
    },
    lands: lens('plans'),
  }),
  keyRow({
    id: 'session.next',
    note: 'walks the list in the order it shows, which follows the last activity',
    open: async (ctx) => {
      useAppStore.setState((state) => ({
        sessions: state.sessions.map((session) =>
          session.id === ctx.sessionId ? { ...session, updatedAt: LATEST_ACTIVITY } : session,
        ),
      }));
      await press('session.next')();
    },
    lands: async (ctx) => expect(useAppStore.getState().currentSessionId).not.toBe(ctx.sessionId),
  }),
  keyRow({
    id: 'session.switcher',
    note: 'Tab with Control held lists the recent sessions, releasing Control opens the chosen one',
    open: async (ctx) => {
      useAppStore.getState().markSessionOpened({ sessionId: ctx.sessionId });
      await press('session.switcher')();
      await visible('listbox', 'Recent sessions');
      fireEvent.keyUp(window, { key: 'Control', code: 'ControlLeft' });
      await settle();
    },
    lands: async (ctx) => {
      expect(useAppStore.getState().currentSessionId).not.toBe(ctx.sessionId);
      expect(screen.queryByRole('listbox', { name: 'Recent sessions' })).toBeNull();
    },
  }),
  keyRow({
    id: 'session.switcherBack',
    note: 'Shift Tab starts at the session opened longest ago',
    open: async (ctx) => {
      useAppStore.getState().markSessionOpened({ sessionId: ctx.sessionId });
      await press('session.switcherBack')();
      await visible('listbox', 'Recent sessions');
      fireEvent.keyUp(window, { key: 'Control', code: 'ControlLeft' });
      await settle();
    },
    lands: async (ctx) => {
      expect(useAppStore.getState().currentSessionId).not.toBe(ctx.sessionId);
      expect(screen.queryByRole('listbox', { name: 'Recent sessions' })).toBeNull();
    },
  }),
  keyRow({
    id: 'session.nextNeedsYou',
    note: 'lands on the questions of the session that is waiting',
    open: async (ctx) => {
      const waiting = useAppStore
        .getState()
        .sessions.find((session) => session.id !== ctx.sessionId);
      if (waiting === undefined) {
        throw new Error('the board seed has no second session');
      }
      useAppStore.setState({
        sessionOpenQuestions: {
          [waiting.id]: [openQuestionFor({ sessionId: brandId<SessionId>({ value: waiting.id }) })],
        },
      });
      await press('session.nextNeedsYou')();
    },
    lands: async (ctx) => {
      const state = useAppStore.getState();
      expect(state.currentSessionId).not.toBe(ctx.sessionId);
      expect(
        state.activeLens[
          brandId<SessionId>({ value: requireValue({ value: state.currentSessionId }) })
        ] ?? null,
      ).toBeNull();
    },
  }),
  keyRow({
    id: 'session.prev',
    open: async () => {
      await press('session.prev')();
    },
    lands: async (ctx) => expect(useAppStore.getState().currentSessionId).not.toBe(ctx.sessionId),
  }),
  pressRow({
    id: 'session.delete',
    lands: async () =>
      expect(await screen.findByRole('dialog', { name: /^Delete .+\?$/ })).toBeDefined(),
  }),
  keyRow({
    id: 'lens.overview',
    open: async () => {
      await openCrumb(/^Artifacts/);
      await press('lens.overview')();
    },
    lands: lens(null),
  }),
  pressRow({ id: 'lens.workflows', lands: both(lens('workflows'), () => heading('Runs')) }),
  keyRow({
    id: 'lens.workflows',
    note: 'on a run that is gone, lands on the Runs list',
    open: async (ctx) => {
      useAppStore.getState().navigate({
        to: sessionPlace({
          sessionId: ctx.sessionId,
          lens: 'workflows',
          target: { kind: 'run', runId: 'keys-run-gone' },
        }),
      });
      await settle();
      await screen.findByText('This run is no longer in this session', undefined);
      await press('lens.workflows')();
    },
    lands: both(lens('workflows'), async (ctx) => {
      await waitFor(() =>
        expect(useAppStore.getState().focusedWorkflowRunId[ctx.sessionId] ?? null).toBeNull(),
      );
      await heading('Runs');
    }),
  }),
  keyRow({
    id: 'lens.workflows',
    note: 'pressed again on the Runs list, stays on the list',
    open: async () => {
      await press('lens.workflows')();
      await heading('Runs');
      await press('lens.workflows')();
    },
    lands: both(lens('workflows'), () => heading('Runs')),
  }),
  pressRow({ id: 'lens.review', lands: branchTab('comments') }),
  pressRow({ id: 'lens.files', lands: changesTab }),
  pressRow({ id: 'lens.plans', lands: both(lens('plans'), () => heading('Artifacts')) }),
  pressRow({
    id: 'lens.scripts',
    lands: async () => {
      await waitFor(() => expect(useAppStore.getState().drawer?.kind).toBe('scripts'), WAIT);
    },
  }),
  pressRow({
    id: 'session.spawned',
    lands: both(
      lens('workflows'),
      placeRowIs({ key: PLACE_ROWS.runsFilter, value: 'running' }),
      () => heading('Runs'),
      async () => {
        await screen.findByRole('button', { name: 'Clear filter' });
      },
    ),
  }),
  keyRow({
    id: 'lens.workflows',
    also: ['session.spawned'],
    note: 'after Runs › Running, opens every run and drops the Running filter',
    open: async () => {
      await press('session.spawned')();
      await screen.findByRole('button', { name: 'Clear filter' });
      await press('lens.workflows')();
    },
    lands: both(lens('workflows'), async () => {
      await waitFor(() => {
        const stack = currentStack(useAppStore.getState());
        expect(stack.entries[stack.index]?.focus.returnRows?.[PLACE_ROWS.runsFilter]).toBe(
          undefined,
        );
      });
      expect(screen.queryByRole('button', { name: 'Clear filter' })).toBeNull();
    }),
  }),
  pressRow({
    id: 'session.terminal',
    lands: async () => {
      await terminalDocked();
      expect(useAppStore.getState().drawer?.kind).toBe('terminal');
    },
  }),
  pressRow({
    id: 'lens.pr',
    lands: both(branchTab('pr'), () => heading(/Stop retried webhooks/)),
  }),
  keyRow({
    id: 'pullRequest.edit',
    open: async () => {
      await press('lens.pr')();
      expect((await findSection(/^Conversation/)).getAttribute('aria-selected')).toBe('true');
      await pressed('pullRequest.edit', document.body);
    },
    lands: async () =>
      expect(await screen.findByRole('textbox', { name: 'Pull request title' })).toBeDefined(),
  }),
  pressRow({ id: 'lens.context', lands: contextTab }),
  keyRow({
    id: 'lens.context',
    note: 'on a page with Context parked closes the page and shows the Context tab',
    open: async (ctx) => {
      useAppStore.getState().openContextDrawer({ sessionId: ctx.sessionId });
      useAppStore.getState().openStudio({ studio: { kind: 'impact', scope: null } });
      await settle();
      await press('lens.context')();
    },
    lands: contextTab,
  }),
  keyRow({
    id: 'lens.context',
    note: "on What's new over Guide with Context parked leaves both pages and shows the Context tab",
    open: async (ctx) => {
      useAppStore.getState().openContextDrawer({ sessionId: ctx.sessionId });
      useAppStore.getState().openStudio({ studio: { kind: 'guide' } });
      useAppStore.getState().openStudio({ studio: { kind: 'changelog' } });
      await settle();
      await press('lens.context')();
    },
    lands: async (ctx) => {
      await contextTab(ctx);
      expect(useAppStore.getState().currentSessionId).toBe(ctx.sessionId);
    },
  }),
  keyRow({
    id: 'lens.context',
    note: 'on a page with nothing parked closes the page and opens the Context tab',
    open: async () => {
      useAppStore.getState().openStudio({ studio: { kind: 'impact', scope: null } });
      await settle();
      await press('lens.context')();
    },
    lands: contextTab,
  }),
  pressRow({
    id: 'ask.open',
    lands: async (ctx) => {
      expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: ctx.sessionId })).toBe(
        true,
      );
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('ask');
      const composer = await screen.findByRole('textbox', { name: 'Ask about this session' });
      await waitFor(() => expect(document.activeElement).toBe(composer));
    },
  }),
  keyRow({
    id: 'browser.address',
    note: 'with the browser on screen the same chord focuses its address, not Ask',
    open: async (ctx) => {
      useAppStore
        .getState()
        .openDrawer({ kind: 'browser', sessionId: ctx.sessionId, payload: null });
      await screen.findByRole('combobox', { name: 'Address or search' });
      await press('browser.address')();
    },
    lands: async (ctx) => {
      const field = await screen.findByRole('combobox', { name: 'Address or search' });
      await waitFor(() => expect(document.activeElement).toBe(field));
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
      expect(selectOpenDrawer(useAppStore.getState())?.sessionId).toBe(ctx.sessionId);
    },
  }),
  keyRow({
    id: 'browser.newTab',
    note: 'with the browser on screen the chord opens an empty address field, not a terminal tab',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.newTab')();
    },
    lands: async () => {
      const field = await screen.findByRole('combobox', { name: 'Address or search' });
      await waitFor(() => expect(document.activeElement).toBe(field));
      expect(field).toHaveProperty('value', '');
    },
  }),
  keyRow({
    id: 'browser.closeTab',
    note: 'with a tab shown the close chord stays in the browser and never closes the pane',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.closeTab')();
    },
    lands: async (ctx) => {
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
      expect(selectOpenDrawer(useAppStore.getState())?.sessionId).toBe(ctx.sessionId);
    },
  }),
  keyRow({
    id: 'browser.reopenTab',
    note: 'puts the last closed tab on the stack back, keeping it when the host cannot open it',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      useAppStore.setState({
        browserClosedTabs: {
          [ctx.sessionId]: [{ url: 'https://acme.example/', title: 'Acme' }],
        },
      });
      await press('browser.reopenTab')();
    },
    lands: async (ctx) => {
      await waitFor(() =>
        expect(useAppStore.getState().browserClosedTabs[ctx.sessionId]?.length).toBeLessThanOrEqual(
          1,
        ),
      );
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
    },
  }),
  keyRow({
    id: 'browser.nextTab',
    also: ['browser.prevTab'],
    note: 'with the browser on screen the bracket chords step its tabs, not the sessions',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.nextTab')();
      await press('browser.prevTab')();
      await press('browser.nextTab')();
    },
    lands: async (ctx) => {
      await waitFor(() =>
        expect(useAppStore.getState().browserActiveTab[ctx.sessionId]).toBe('tab-docs'),
      );
      expect(useAppStore.getState().currentSessionId).toBe(ctx.sessionId);
    },
  }),
  keyRow({
    id: 'browser.find',
    note: 'with the browser on screen the chord opens its find bar, not workspace search',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.find')();
    },
    lands: async () => {
      await screen.findByRole('search', { name: 'Find in page' });
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
      expect(screen.queryByRole('combobox', { name: 'Search' })).toBeNull();
    },
  }),
  keyRow({
    id: 'browser.console',
    note: 'with a tab shown the chord opens the console under the page, inside the pane',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.console')();
    },
    lands: async () => {
      await screen.findByRole('region', { name: 'Console' });
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
    },
  }),
  keyRow({
    id: 'browser.pin',
    note: 'pins the shown tab to the project of the session',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.pin')();
    },
    lands: async () => {
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
    },
  }),
  keyRow({
    id: 'browser.sendToAgent',
    note: 'reads the shown page for the agent of the session and reads nothing from a tab with no live page',
    open: async (ctx) => {
      await openBrowserOnTabs(ctx);
      await press('browser.sendToAgent')();
    },
    lands: async () => {
      expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('browser');
      expect(useAppStore.getState().outputHandoffs).toEqual({});
    },
  }),
];

const STARRED_TITLES = [
  'Retried webhooks post a second credit',
  'Payout hold copy',
  'Ledger drift',
];

const starredIssue = (index: number): StarredIssue => {
  const workspaceId = brandId<WorkspaceId>({
    value: requireValue({ value: useAppStore.getState().currentWorkspaceId }),
  });
  return {
    workspaceId,
    provider: 'linear',
    externalId: `keys-issue-${index}`,
    identifier: `HBL-50${index + 1}`,
    container: 'HBL',
    title: STARRED_TITLES[index] ?? 'Starred',
    url: `https://linear.example.test/HBL-50${index + 1}`,
    state: 'open',
    stateLabel: 'Todo',
    starredAt: brandId<IsoDateTime>({ value: `2026-09-0${index + 1}T10:00:00.000Z` }),
    refreshedAt: brandId<IsoDateTime>({ value: `2026-09-0${3 - index}T10:00:00.000Z` }),
  };
};

const seedInbox = async (): Promise<void> => {
  const workspaceId = brandId<WorkspaceId>({
    value: requireValue({ value: useAppStore.getState().currentWorkspaceId }),
  });
  useAppStore.setState({
    starredIssues: { [workspaceId]: [0, 1, 2].map(starredIssue) },
  });
  await clickButton('Tasks');
  await visible('listbox', 'Starred');
};

const inboxRows = (): ReadonlyArray<HTMLElement> =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-row-key]'));

const inboxRowButton = (identifier: string): HTMLElement => {
  const row = inboxRows().find((candidate) => candidate.textContent?.includes(identifier));
  const button = row ?? null;
  if (button === null) {
    throw new Error(`the inbox lists no ${identifier}`);
  }
  return button;
};

const selectedIdentifier = (): string | undefined =>
  inboxRows()
    .find((row) => row.getAttribute('data-selected') === 'true')
    ?.textContent?.match(/HBL-\d+/)?.[0];

const cursorIdentifier = (): string | undefined =>
  inboxRows()
    .find((row) => row.hasAttribute('data-cursor'))
    ?.textContent?.match(/HBL-\d+/)?.[0];

const inboxKey = (id: ShortcutId, target: () => Element = () => document.body): Row['open'] => {
  return async () => {
    await seedInbox();
    await pressed(id, target());
  };
};

const openUrls = (): ReadonlyArray<string> =>
  vi
    .mocked(invoke)
    .mock.calls.filter(([command]) => command === 'open_url')
    .map(([, args]) => {
      if (!isRecord(args) || typeof args.url !== 'string') {
        throw new Error('Missing URL');
      }
      return args.url;
    });

const withBranchlessSession = (ctx: Ctx): void => {
  const state = useAppStore.getState();
  useAppStore.setState({
    sessionBranches: { ...state.sessionBranches, [ctx.sessionId]: '' },
    sessionProjectMounts: { ...state.sessionProjectMounts, [ctx.sessionId]: [] },
  });
};

const connectTools = (): void => {
  const state = useAppStore.getState();
  const workspaceId = brandId<WorkspaceId>({
    value: requireValue({ value: state.currentWorkspaceId }),
  });
  const base = {
    workspaceId,
    projectId: null,
    id: brandId<IntegrationBindingId>({ value: 'keys-binding-harborline' }),
    credentialId: brandId<IntegrationCredentialId>({ value: 'keys-credential-harborline' }),
    createdAt: LATEST_ACTIVITY,
    updatedAt: LATEST_ACTIVITY,
  };
  const bindings: ReadonlyArray<IntegrationBinding> = [
    {
      ...base,
      provider: 'linear',
      config: {
        workspaceUrlKey: 'harborline',
        viewerUserId: 'harborline',
        viewerName: 'Harborline',
      },
    },
    {
      ...base,
      provider: 'gitlab',
      config: { userName: 'Harborline', userId: 'harborline', host: 'https://gitlab.com' },
    },
    {
      ...base,
      provider: 'jira',
      config: {
        siteUrl: 'https://harborline.atlassian.net',
        email: 'harborline@example.test',
        projectKey: 'HAR',
      },
    },
    {
      ...base,
      provider: 'slack',
      config: {
        teamId: 'harborline',
        teamName: 'Harborline',
        userId: 'harborline',
        followedChannels: [],
        hasSelectedChannels: true,
        includePrivate: false,
        agentPolicy: { readFollowed: 'allow', readOthers: 'off', reply: 'ask', react: 'ask' },
        signature: { agents: true, own: false, text: 'Harborline' },
      },
    },
  ];
  useAppStore.setState({
    workspaceIntegrations: {
      ...state.workspaceIntegrations,
      [workspaceId]: bindings,
    },
  });
};

const pressConnected =
  (id: ShortcutId): Row['open'] =>
  async () => {
    connectTools();
    await press(id)();
  };

export const MORE_KEY_ROWS: ReadonlyArray<Row> = [
  keyRow({
    id: 'app.close',
    note: 'File > Close in the macOS menu bar closes one level, once',
    open: async (ctx) => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: ctx.sessionId }) });
      await settle();
      useAppStore.getState().openStudio({
        studio: { kind: 'chat', chatId: brandedId<ChatId>({ value: 'keys-menu-close-chat' }) },
      });
      await settle();
      await pickMenuItem({ id: 'app.close' });
    },
    lands: async (ctx) => {
      await waitFor(() => expect(useAppStore.getState().appStudio).toBeNull());
      expect(useAppStore.getState().currentSessionId).toBe(ctx.sessionId);
    },
  }),
  keyRow({
    id: 'slot.close',
    note: 'File > Close the panel in the macOS menu bar closes the top of the slot',
    open: async (ctx) => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: ctx.sessionId }) });
      await settle();
      useAppStore.getState().clearDrawer();
      useAppStore.getState().openDrawer({
        kind: 'conversation',
        sessionId: ctx.sessionId,
        payload: { threadId: 'thread-harborline' },
      });
      await settle();
      useAppStore
        .getState()
        .openDrawer({ kind: 'new', sessionId: ctx.sessionId, payload: { form: 'report' } });
      await settle();
      await pickMenuItem({ id: 'slot.close' });
    },
    lands: async () => {
      await waitFor(() => expect(selectOpenDrawer(useAppStore.getState())).toBeNull());
      expect(useAppStore.getState().drawerBack).toBeNull();
    },
  }),
  keyRow({
    id: 'report.open',
    note: 'Help > Report a Bug in the macOS menu bar opens one sheet',
    open: async () => {
      await pickMenuItem({ id: 'report.open' });
    },
    lands: async () => {
      expect(await screen.findAllByRole('dialog', { name: 'Report a bug' })).toHaveLength(1);
    },
  }),
  {
    name: 'menu: Go > Browser shows the Browser dock, hides it on a second pick, and opens no page',
    covers: ['menu:menu.browser'],
    open: async () => {
      await pickMenuItem({ id: 'menu.browser' });
      await waitFor(() => expect(useAppStore.getState().drawer?.kind).toBe('browser'));
      await pickMenuItem({ id: 'menu.browser' });
      await waitFor(() => expect(useAppStore.getState().drawer).toBeNull());
      await pickMenuItem({ id: 'menu.browser' });
      await waitFor(() => expect(useAppStore.getState().drawer?.kind).toBe('browser'));
    },
    lands: async () => {
      expect(useAppStore.getState().drawer?.kind).toBe('browser');
      expect(useAppStore.getState().appStudio).toBeNull();
    },
  },
  keyRow({
    id: 'app.undo',
    note: 'the web view takes the undo key once, so the native Undo item never runs too',
    open: async () => {
      undoRuns.length = 0;
      useAppStore.getState().undoable({
        message: 'Opened agents',
        undo: async () => {
          undoRuns.push(1);
        },
      });
      await focusAnchor();
      const event = pressShortcut({ id: 'app.undo' });
      undoPrevented.push(event.defaultPrevented);
      await settle();
    },
    lands: async () => {
      await waitFor(() => expect(undoRuns).toEqual([1]));
      expect(undoPrevented.at(-1)).toBe(true);
    },
  }),
  keyRow({
    id: 'session.new',
    note: 'off a session overview the new chord starts a session',
    open: async () => {
      useAppStore.getState().openStudio({ studio: { kind: 'guide' } });
      await settle();
      await pressed('session.new', document.body);
    },
    lands: () => heading('New session'),
  }),
  keyRow({
    id: 'chat.newHere',
    note: 'on the Chat page the new chord means a new chat, not a session',
    open: async () => {
      const state = useAppStore.getState();
      const workspaceId = state.currentWorkspaceId;
      if (workspaceId === null) {
        throw new Error('The journey needs its workspace');
      }
      state.openStudio({
        studio: { kind: 'chat', chatId: brandedId<ChatId>({ value: 'keys-here-chat' }) },
      });
      await settle();
      await pressed('chat.newHere', document.body);
    },
    lands: async () => {
      await waitFor(() => {
        expect(useAppStore.getState().appStudio).toEqual({ kind: 'chat', chatId: null });
      });
    },
  }),
  keyRow({
    id: 'terminal.newHere',
    note: 'on the Terminal page the new chord opens a terminal, not a session',
    open: async () => {
      await openTerminalPage();
      await screen.findByRole('heading', { name: 'No terminal yet' });
      await pressed('terminal.newHere', document.body);
    },
    lands: async () => waitFor(() => expect(terminalRows().length).toBeGreaterThan(0)),
  }),
  keyRow({
    id: 'home.newWorkspace',
    note: 'on Home, with no workspace open, the new chord opens New workspace in place',
    open: async () => {
      useAppStore.setState({ currentWorkspaceId: null, currentSessionId: null });
      await screen.findByRole('list', { name: 'Workspaces' });
      await pressed('home.newWorkspace', document.body);
    },
    lands: async () => {
      await screen.findByRole('form', { name: 'New workspace' });
      expect(useAppStore.getState().appStudio?.kind).toBe('addWorkspace');
      screen.getByRole('heading', { level: 1, name: 'Goodboy' });
    },
  }),
  keyRow({
    id: 'terminal.closeTab',
    note: 'on the Terminal page the close chord closes the selected tab, not the page',
    open: async () => {
      await openTerminalPage();
      await screen.findByRole('heading', { name: 'No terminal yet' });
      await pressed('terminal.newHere', document.body);
      await waitFor(() => expect(terminalRows().length).toBe(1));
      await pressed('terminal.closeTab', document.body);
    },
    lands: async () => {
      await waitFor(() => expect(terminalRows().length).toBe(0));
      expect(useAppStore.getState().appStudio?.kind).toBe('terminal');
    },
  }),
  keyRow({
    id: 'app.close',
    note: 'closes the open page one level and never quits',
    open: async () => {
      useAppStore.getState().openStudio({
        studio: { kind: 'chat', chatId: brandedId<ChatId>({ value: 'keys-close-chat' }) },
      });
      await settle();
      await pressed('app.close', document.body);
    },
    lands: async () => {
      await waitFor(() => expect(useAppStore.getState().appStudio).toBeNull());
    },
  }),
  keyRow({
    id: 'nav.up',
    note: 'from Impact, Spend and a provider goes up to Spend, as the trail shows',
    open: async () => {
      useAppStore.getState().openStudio({
        studio: { kind: 'impact', scope: { kind: 'provider', provider: 'anthropic' } },
      });
      await settle();
      await pressed('nav.up', document.body);
    },
    lands: async () => {
      await waitFor(() => {
        expect(useAppStore.getState().appStudio).toEqual({
          kind: 'impact',
          scope: { kind: 'spend' },
        });
      });
    },
  }),
  keyRow({
    id: 'nav.up',
    note: 'at the root of a page with no trail closes the page',
    open: async () => {
      useAppStore.getState().openStudio({ studio: { kind: 'impact', scope: { kind: 'spend' } } });
      await settle();
      await pressed('nav.up', document.body);
    },
    lands: async () => {
      await waitFor(() => expect(useAppStore.getState().appStudio).toBeNull());
    },
  }),
  keyRow({
    id: 'ask.reset',
    note: 'inside the Ask panel, the new chord resets the chat, not a session',
    open: async (ctx) => {
      await press('ask.open')();
      const composer = await screen.findByRole('textbox', { name: 'Ask about this session' });
      useAppStore.setState((state) => ({
        askThreadId: {
          ...state.askThreadId,
          [ctx.sessionId]: brandedId<ChatId>({ value: 'keys-ask-thread' }),
        },
      }));
      composer.focus();
      await pressed('ask.reset', composer);
    },
    lands: async (ctx) => {
      await waitFor(() => expect(useAppStore.getState().askThreadId[ctx.sessionId]).toBeNull());
    },
  }),
  keyRow({
    id: 'agent.stop',
    also: ['ask.open'],
    note: 'in Ask a streaming reply arms the stop before the panel closes, then stops it',
    open: async (ctx) => {
      await press('ask.open')();
      const composer = await screen.findByRole('textbox', { name: 'Ask about this session' });
      const threadId = brandedId<ChatId>({ value: 'keys-ask-stream' });
      askStops.length = 0;
      useAppStore.setState((state) => ({
        askThreadId: { ...state.askThreadId, [ctx.sessionId]: threadId },
        askStreams: {
          ...state.askStreams,
          [threadId]: {
            runId: brandId<ProviderRunId>({ value: 'run-keys-ask' }),
            messageId: brandedId<ChatMessageId>({ value: 'keys-ask-reply' }),
            isStopping: false,
          },
        },
        stopAskReply: vi.fn(async ({ sessionId }: { readonly sessionId: SessionId }) => {
          askStops.push(sessionId);
        }),
      }));
      await screen.findByRole('button', { name: 'Stop' });
      composer.focus();
      const armed = pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
      expect(armed.defaultPrevented).toBe(true);
      await screen.findByText('Esc again to stop', undefined);
      expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: ctx.sessionId })).toBe(
        true,
      );
      expect(askStops).toEqual([]);
      pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
    },
    lands: async (ctx) => {
      expect(askStops).toEqual([ctx.sessionId]);
      expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: ctx.sessionId })).toBe(
        true,
      );
    },
  }),
  keyRow({
    id: 'agent.stop',
    also: ['ask.open'],
    note: 'in Ask with no reply streaming, Esc closes the panel',
    open: async () => {
      await press('ask.open')();
      const composer = await screen.findByRole('textbox', { name: 'Ask about this session' });
      composer.focus();
      pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
    },
    lands: async (ctx) => {
      await waitFor(() =>
        expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: ctx.sessionId })).toBe(
          false,
        ),
      );
      expect(screen.queryByText('Esc again to stop')).toBeNull();
    },
  }),
  keyRow({
    id: 'view.reload',
    note: 'in a session it refreshes that session and never reloads the window',
    open: async () => {
      reloads.length = 0;
      await press('view.reload')();
    },
    lands: async (ctx) => {
      await waitFor(() => expect(useAppStore.getState().sessionSyncing[ctx.sessionId]).toBe(true));
      expect(reloads).toHaveLength(0);
    },
  }),
  keyRow({
    id: 'overview.newHere',
    note: 'on a session overview the new chord opens the New menu, not a new session',
    open: async () => {
      await settle();
      await pressed('overview.newHere', document.body);
    },
    lands: () => visible('menu', 'New'),
  }),
  keyRow({
    id: 'session.linkWork',
    note: 'on the Context tab, where the Linked card lives',
    open: async () => {
      await sessionLevel();
      await settle();
      await pressed('session.linkWork', document.body);
    },
    lands: () => visible('dialog', 'Link work'),
  }),
  keyRow({
    id: 'lens.explore',
    open: async (ctx) => {
      withBranchlessSession(ctx);
      await settle();
      await focusAnchor();
      await pressed('lens.explore');
    },
    lands: both(lens('files'), placeRowIs({ key: PLACE_ROWS.changesMode, value: 'all' })),
  }),
  keyRow({
    id: 'lens.explore',
    note: 'on a session with a branch opens its Changes tab on All files',
    open: async () => {
      await focusAnchor();
      await pressed('lens.explore');
    },
    lands: both(changesTab, placeRowIs({ key: PLACE_ROWS.changesMode, value: 'all' })),
  }),
  keyRow({
    id: 'lens.linear',
    open: pressConnected('lens.linear'),
    lands: () => visible('dialog', 'Link work'),
  }),
  keyRow({
    id: 'lens.gitlab_issues',
    open: pressConnected('lens.gitlab_issues'),
    lands: () => visible('dialog', 'Link work'),
  }),
  keyRow({
    id: 'lens.jira_issues',
    open: pressConnected('lens.jira_issues'),
    lands: () => visible('dialog', 'Link work'),
  }),
  keyRow({
    id: 'lens.slack_threads',
    open: pressConnected('lens.slack_threads'),
    lands: () => visible('dialog', 'Link work'),
  }),
  keyRow({
    id: 'composer.submit',
    note: 'in the workspace switcher it opens the picked workspace in a new window',
    open: async () => {
      seedWorkspaces();
      spawnedWindows.length = 0;
      await press('workspace.switcher')();
      const field = await screen.findByRole('searchbox', { name: 'Search workspaces' });
      field.focus();
      await pressed('composer.submit', field);
    },
    lands: async () => {
      await waitFor(() => expect(spawnedWindows).toHaveLength(1));
      expect(
        useAppStore.getState().workspaces.find((workspace) => workspace.id === spawnedWindows[0])
          ?.name,
      ).toBe('Harborline Labs');
    },
  }),
  keyRow({
    id: 'list.next',
    open: async () => {
      await seedInbox();
      const first = inboxRowButton('HBL-501');
      first.focus();
      await pressed('list.next', first);
    },
    lands: async () => {
      expect(cursorIdentifier()).toBe('HBL-502');
      expect(selectedIdentifier()).toBeUndefined();
    },
  }),
  keyRow({
    id: 'list.previous',
    open: async () => {
      await seedInbox();
      const first = inboxRowButton('HBL-501');
      first.focus();
      await pressed('list.next', first);
      await pressed('list.next', first);
      await pressed('list.previous', first);
    },
    lands: async () => {
      expect(cursorIdentifier()).toBe('HBL-502');
      expect(selectedIdentifier()).toBeUndefined();
    },
  }),
  keyRow({
    id: 'list.open',
    open: async (ctx) => {
      await inboxKey('list.open')(ctx);
      await pressed('list.open', document.body);
    },
    lands: () => visible('list', 'Picked issues'),
  }),
  keyRow({
    id: 'list.openInTool',
    open: async (ctx) => {
      useAppStore.setState((state) => ({
        settings: { ...state.settings, [SETTING_LINKS_OPEN]: 'browser' },
      }));
      await inboxKey('list.openInTool')(ctx);
    },
    lands: async () =>
      waitFor(() => expect(openUrls()).toContain('https://linear.example.test/HBL-501')),
  }),
  keyRow({
    id: 'list.reply',
    open: inboxKey('list.reply'),
    lands: async () => waitFor(() => expect(document.activeElement?.tagName).toBe('TEXTAREA')),
  }),
  keyRow({
    id: 'list.star',
    open: inboxKey('list.star'),
    lands: async () =>
      waitFor(() => {
        const removals = vi
          .mocked(invoke)
          .mock.calls.filter(([command]) => command === 'db_execute')
          .map(([, args]) => sqlCall({ value: args }))
          .filter((call) => /DELETE FROM workspace_starred_issues/.test(call.sql));
        expect(removals).toHaveLength(1);
        expect(removals[0]?.params).toContain('keys-issue-0');
      }),
  }),
  keyRow({
    id: 'list.search',
    open: inboxKey('list.search'),
    lands: async () =>
      expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search tasks' })),
  }),
];

export type WorldRow = {
  readonly name: string;
  readonly covers: ReadonlyArray<string>;
  readonly world: 'resolve' | 'run';
  readonly open: () => Promise<void>;
  readonly lands: () => Promise<void>;
};

const WORLDS: Readonly<Record<WorldRow['world'], () => void>> = {
  resolve: () => seedResolveScene({ expandedThreadId: null }),
  run: () => seedActivityRunScene(),
};

export const bootWorld = async ({
  world,
}: {
  readonly world: WorldRow['world'];
}): Promise<void> => {
  worldDatabase.answersEmpty = world === 'resolve';
  const { navigate } = useAppStore.getState();
  WORLDS[world]();
  useAppStore.setState({ navigate });
  clearMocks();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  const state = useAppStore.getState();
  useAppStore.setState({
    sessionBranches: {
      ...state.sessionBranches,
      ...Object.fromEntries(
        Object.entries(state.sessionProjectMounts).flatMap(([sessionId, mounts]) => {
          const branch = mounts[0]?.branch;
          return branch === undefined || branch === null ? [] : [[sessionId, branch]];
        }),
      ),
      ...(state.currentSessionId === null
        ? {}
        : { [state.currentSessionId]: state.sessionBranches[state.currentSessionId] ?? 'hl/keys' }),
    },
    hydrate: async () => undefined,
    checkForUpdates: async () => undefined,
    hydrated: true,
    isShellReady: true,
    bootPhase: 'ready',
  });
  render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
  await settle(6);
};

const worldRow = (row: {
  readonly id: ShortcutId;
  readonly also?: ReadonlyArray<ShortcutId>;
  readonly world: WorldRow['world'];
  readonly note?: string;
  readonly open: WorldRow['open'];
  readonly lands: WorldRow['lands'];
}): WorldRow => ({
  name: `key ${row.id} (${shortcutGlyphs(row.id)}), ${row.world} world${row.note === undefined ? '' : `, ${row.note}`}`,
  covers: [row.id, ...(row.also ?? [])].map((id) => `key:${id}`),
  world: row.world,
  open: row.open,
  lands: row.lands,
});

const THREADS = {
  typo: 'PRRT_thread_typo',
  metrics: 'PRRT_thread_retry_metrics',
  constant: 'PRRT_thread_retry_constant',
  skipped: 'PRRT_thread_flaky_test',
} as const;

const threadRow = (threadId: string): HTMLElement => {
  const row = document.querySelector<HTMLElement>(`[data-thread-id="${threadId}"]`);
  if (row === null) {
    throw new Error(`the review lists no ${threadId}`);
  }
  return row;
};

const openReview = async (): Promise<void> => {
  await press('lens.review')();
  await waitFor(() => {
    const sessionId = useAppStore.getState().currentSessionId;
    expect(sessionId === null ? null : useAppStore.getState().branchTab[sessionId]).toBe(
      'comments',
    );
  });
  await waitFor(
    () => expect(document.querySelector('nav[aria-label="Review"]')).not.toBeNull(),
    WAIT,
  );
};

const neighbourOf = (threadId: string, step: 1 | -1): string | null => {
  const ids = Array.from(document.querySelectorAll('[data-thread-id]')).map(
    (row) => row.getAttribute('data-thread-id') ?? '',
  );
  return ids[ids.indexOf(threadId) + step] ?? null;
};

const focusThread = async (threadId: string): Promise<HTMLElement> => {
  for (const toggle of document.querySelectorAll<HTMLElement>(
    'nav[aria-label="Review"] button[aria-expanded="false"]',
  )) {
    if (document.querySelector(`[data-thread-id="${threadId}"]`) !== null) {
      break;
    }
    toggle.click();
    await settle();
  }
  const row = threadRow(threadId);
  fireEvent.click(row);
  await settle();
  const current = threadRow(threadId);
  current.focus();
  return current;
};

const reviewKey =
  (id: ShortcutId, threadId: string): WorldRow['open'] =>
  async () => {
    await openReview();
    const row = await focusThread(threadId);
    await pressed(id, row);
  };

const currentThread = (): string | null =>
  document.querySelector('[data-thread-id][aria-current="true"]')?.getAttribute('data-thread-id') ??
  null;

const resolveIdsOf = (threadId: string): ReadonlyArray<string> => {
  const state = useAppStore.getState();
  const items =
    state.currentSessionId === null
      ? []
      : (state.sessionResolveQueueItems[state.currentSessionId] ?? []);
  return [
    threadId,
    ...items.filter((entry) => entry.item.threadId === threadId).map((entry) => entry.item.id),
  ];
};

const resolveWrites = (threadId: string): number => {
  const ids = resolveIdsOf(threadId);
  return vi
    .mocked(invoke)
    .mock.calls.filter(([command]) => command === 'db_execute')
    .map(([, args]) => sqlCall({ value: args }))
    .filter((call) => /resolve_/.test(call.sql) && ids.some((id) => call.params.includes(id)))
    .length;
};

let writesBefore = 0;
let neighbour: string | null = null;

const writesAfter = (threadId: string) => async (): Promise<void> =>
  waitFor(() => expect(resolveWrites(threadId)).toBeGreaterThan(writesBefore));

const reviewWrite =
  (id: ShortcutId, threadId: string): WorldRow['open'] =>
  async () => {
    await openReview();
    const row = await focusThread(threadId);
    writesBefore = resolveWrites(threadId);
    await pressed(id, row);
  };

export const WORLD_ROWS: ReadonlyArray<WorldRow> = [
  worldRow({
    id: 'review.next',
    world: 'resolve',
    open: async () => {
      await openReview();
      neighbour = neighbourOf(THREADS.metrics, 1);
      await pressed('review.next', await focusThread(THREADS.metrics));
    },
    lands: async () => waitFor(() => expect(currentThread()).toBe(neighbour)),
  }),
  worldRow({
    id: 'review.previous',
    world: 'resolve',
    open: reviewKey('review.previous', THREADS.metrics),
    lands: async () => waitFor(() => expect(currentThread()).not.toBe(THREADS.metrics)),
  }),
  worldRow({
    id: 'review.down',
    world: 'resolve',
    open: async () => {
      await openReview();
      neighbour = neighbourOf(THREADS.metrics, 1);
      await pressed('review.down', await focusThread(THREADS.metrics));
    },
    lands: async () => waitFor(() => expect(currentThread()).toBe(neighbour)),
  }),
  worldRow({
    id: 'review.up',
    world: 'resolve',
    open: reviewKey('review.up', THREADS.metrics),
    lands: async () => waitFor(() => expect(currentThread()).not.toBe(THREADS.metrics)),
  }),
  worldRow({
    id: 'review.select',
    world: 'resolve',
    open: reviewKey('review.select', THREADS.constant),
    lands: () => visible('toolbar', 'Selected comments'),
  }),
  worldRow({
    id: 'review.selectAll',
    world: 'resolve',
    open: async () => {
      await openReview();
      await pressed('review.selectAll', await focusThread(THREADS.metrics));
    },
    lands: () => visible('toolbar', 'Selected comments'),
  }),
  worldRow({
    id: 'review.fix',
    world: 'resolve',
    open: reviewKey('review.fix', THREADS.constant),
    lands: async () => {
      await waitFor(() =>
        expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('fix-comments'),
      );
    },
  }),
  worldRow({
    id: 'review.skip',
    world: 'resolve',
    open: reviewWrite('review.skip', THREADS.constant),
    lands: writesAfter(THREADS.constant),
  }),
  worldRow({
    id: 'review.undo',
    world: 'resolve',
    note: 'resumes a skipped comment',
    open: reviewWrite('review.undo', THREADS.skipped),
    lands: writesAfter(THREADS.skipped),
  }),
  worldRow({
    id: 'review.reply',
    world: 'resolve',
    note: 'opens the reply box on a comment nobody started',
    open: reviewKey('review.reply', THREADS.constant),
    lands: async () => waitFor(() => expect(document.activeElement?.tagName).toBe('TEXTAREA')),
  }),
  worldRow({
    id: 'review.edit',
    world: 'resolve',
    open: reviewKey('review.edit', THREADS.metrics),
    lands: async () => waitFor(() => expect(document.activeElement?.tagName).toBe('TEXTAREA')),
  }),
  worldRow({
    id: 'activity.openRun',
    world: 'run',
    open: async () => {
      const sessionId = useAppStore.getState().currentSessionId;
      if (sessionId === null) {
        throw new Error('the run world has no current session');
      }
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) });
      const openActivity = await waitFor(() => {
        const link = document.querySelector<HTMLElement>('[data-overview-log] [role="link"]');
        if (link === null) {
          throw new Error('the overview has no activity link');
        }
        return link;
      });
      openActivity.click();
      const lane = await waitFor(() => {
        const row = Array.from(
          document.querySelectorAll<HTMLElement>('button[aria-keyshortcuts="Shift+Enter"]'),
        ).find((button) => /Open run/.test(button.getAttribute('aria-description') ?? ''));
        if (row === undefined) {
          throw new Error('the full log has no run row');
        }
        return row;
      });
      lane.focus();
      await pressed('activity.openRun', lane);
    },
    lands: async () =>
      waitFor(() =>
        expect(Object.values(useAppStore.getState().activeLens)).toContain('workflows'),
      ),
  }),
];

const QUEUE_SELECT = /FROM resolve_queue_items q/;

const queueRows = (sessionId: string): ReadonlyArray<Record<string, unknown>> => {
  const entries =
    useAppStore.getState().sessionResolveQueueItems[brandId<SessionId>({ value: sessionId })] ?? [];
  return entries.map(({ item, thread }) => ({
    ...item,
    threadRowId: thread.id,
    projectId: thread.projectId,
    prNumber: thread.prNumber,
    originKind: thread.originKind,
    diffCommentId: thread.diffCommentId,
    state: thread.state,
    stage: thread.stage,
    stateReason: thread.stateReason,
    revision: thread.revision,
    threadGeneration: thread.generation,
    threadReopenedFromThreadId: thread.reopenedFromThreadId,
    activeAttemptId: thread.activeAttemptId,
    disposition: thread.disposition,
    replyDraft: thread.replyDraft,
    commitShas: thread.commitShas === null ? null : JSON.stringify(thread.commitShas),
    fixupOfSha: thread.fixupOfSha,
    replacesSha: thread.replacesSha,
    question: thread.question,
    replyPostedAt: thread.replyPostedAt,
    replyId: thread.replyId,
    githubResolved: thread.githubResolved === null ? null : thread.githubResolved ? 1 : 0,
    closedAt: thread.closedAt,
    closedSource: thread.closedSource,
    threadCreatedAt: thread.createdAt,
    threadUpdatedAt: thread.updatedAt,
  }));
};

const KEYS_DIFF = [
  'diff --git a/src/ledger.ts b/src/ledger.ts',
  'index 1111111..2222222 100644',
  '--- a/src/ledger.ts',
  '+++ b/src/ledger.ts',
  '@@ -1,3 +1,4 @@',
  ' export const credit = 1;',
  '+export const retryCredit = 2;',
  ' export const debit = 3;',
  ' export const total = 4;',
  'diff --git a/src/notify.ts b/src/notify.ts',
  'index 3333333..4444444 100644',
  '--- a/src/notify.ts',
  '+++ b/src/notify.ts',
  '@@ -1,2 +1,3 @@',
  ' export const channel = 1;',
  '+export const backoff = 2;',
  ' export const retries = 3;',
  'diff --git a/src/payout.ts b/src/payout.ts',
  'index 5555555..6666666 100644',
  '--- a/src/payout.ts',
  '+++ b/src/payout.ts',
  '@@ -1,2 +1,3 @@',
  ' export const hold = 1;',
  '+export const delay = 2;',
  ' export const release = 3;',
  '',
].join('\n');

export const keysBridge = (command: string, args?: BridgeArgs): Promise<unknown> => {
  if (command === 'history_restore') {
    return Promise.resolve({
      kind: 'moved',
      head: 'history-key-head',
      backupRef: 'history-key-reciprocal',
      carriedCount: 0,
    });
  }
  if (command === 'worktree_diff') {
    return Promise.resolve(KEYS_DIFF);
  }
  if (command === 'db_select' && QUEUE_SELECT.test(args?.sql ?? '')) {
    const sessionId = useAppStore.getState().currentSessionId;
    return Promise.resolve(sessionId === null ? [] : queueRows(sessionId));
  }
  if (command === 'db_select' && worldDatabase.answersEmpty) {
    return Promise.resolve([]);
  }
  return bridge(command, args);
};

const standaloneAgent = (ctx: Ctx): AgentId => {
  const agent = (useAppStore.getState().sessionPhaseRuns[ctx.sessionId] ?? []).find(
    (candidate) => candidate.workflowRunId == null && candidate.deletedAt == null,
  );
  if (agent === undefined) {
    throw new Error('the seeded session has no standalone agent');
  }
  return agent.id;
};

const composerKeys: { last: KeyboardEvent | null } = { last: null };

const escapePlaceKey: { before: string | null } = { before: null };

const placeKeyNow = (): string => {
  const stack = currentStack(useAppStore.getState());
  const top = stack.entries[stack.index];
  return top === undefined ? '' : locationKey({ place: top.place });
};

const stopRequested: Array<string> = [];

const openAgentChat = async (ctx: Ctx): Promise<HTMLElement> => {
  hydrateBranches();
  useAppStore.getState().navigate({
    to: agentPlace({
      sessionId: ctx.sessionId,
      agentId: standaloneAgent(ctx),
    }),
  });
  await settle();
  const composer = await screen.findByPlaceholderText(/^What should .* build\?/, undefined);
  composer.focus();
  return composer;
};

const dbWrites = (
  pattern: RegExp,
): ReadonlyArray<{ sql: string; params: ReadonlyArray<unknown> }> =>
  vi
    .mocked(invoke)
    .mock.calls.filter(([command]) => command === 'db_execute')
    .map(([, args]) => sqlCall({ value: args }))
    .filter((call) => pattern.test(call.sql));

const sidebarRow = async (ctx: Ctx): Promise<HTMLElement> => {
  await waitFor(() =>
    expect(document.querySelector(`[data-select-id="${ctx.sessionId}"]`)).not.toBeNull(),
  );
  return requireValue({
    value: document.querySelector<HTMLElement>(`[data-select-id="${ctx.sessionId}"]`),
  });
};

const emitTwoNotifications = async (): Promise<void> => {
  const { emitNotification } = useAppStore.getState();
  void emitNotification({ kind: 'summarizer-degraded', severity: 'warning', title: 'First alert' });
  await new Promise((resolve) => setTimeout(resolve, 5));
  void emitNotification({
    kind: 'summarizer-degraded',
    severity: 'warning',
    title: 'Second alert',
  });
  await settle();
};

const findStatus = (): HTMLElement | null => screen.queryByTestId('find-in-view');

const findSummary = (): string => findStatus()?.textContent ?? '';

type FindPosition = {
  readonly index: number;
  readonly total: number;
};

const findPosition = (): FindPosition | null => {
  const match = /(\d+) of (\d+)/.exec(findSummary());
  return match === null ? null : { index: Number(match[1]), total: Number(match[2]) };
};

let firstFindIndex = 0;

const rememberSearch = (text: string): void => {
  useAppStore.setState({ lastSearchText: text });
};

const openDiff = async (): Promise<void> => {
  await press('lens.files')();
  expect(await screen.findByRole('button', { name: /^Compared with / })).toBeDefined();
};

const activeTreeFile = async (): Promise<string> =>
  (
    await waitFor(() => {
      const row = document.querySelector('nav[aria-label="Changed files"] [aria-current="true"]');
      expect(row).not.toBeNull();
      return row;
    })
  )?.textContent ?? '';

let terminalTabCount = 0;

const openBoardCard = async (): Promise<HTMLElement> => {
  await press('session.board')();
  await heading('Board');
  await settle();
  const card = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-select-id]');
    expect(found).not.toBeNull();
    return requireValue({ value: found });
  });
  fireEvent.mouseOver(card);
  return card;
};

const selectUnderPointer = async (): Promise<void> => {
  await openBoardCard();
  await pressed('selection.toggle', document.body);
  await visible('toolbar', /^1 selected$/);
};

const SELECTION_KEY_ROWS: ReadonlyArray<Row> = [
  keyRow({
    id: 'selection.toggle',
    open: async () => {
      await openBoardCard();
      await pressed('selection.toggle', document.body);
    },
    lands: () => visible('toolbar', /^1 selected$/),
  }),
  keyRow({
    id: 'selection.all',
    open: async () => {
      await openBoardCard();
      await pressed('selection.all', document.body);
    },
    lands: async () => {
      const bar = await screen.findByRole('toolbar', { name: /^\d+ selected$/ });
      expect(Number.parseInt(bar.getAttribute('aria-label') ?? '0', 10)).toBeGreaterThan(1);
    },
  }),
  keyRow({
    id: 'selection.clear',
    open: async () => {
      await selectUnderPointer();
      await pressed('selection.clear', document.body);
    },
    lands: async () =>
      waitFor(() => expect(screen.queryByRole('toolbar', { name: /selected$/ })).toBeNull()),
  }),
  keyRow({
    id: 'selection.delete',
    open: async () => {
      await selectUnderPointer();
      await pressed('selection.delete', document.body);
    },
    lands: () => visible('group', 'Delete 1 session?'),
  }),
];

const terminalRows = (): ReadonlyArray<Element> => [
  ...document.querySelectorAll('[data-terminal-tab]'),
];

const tabButtons = (): ReadonlyArray<HTMLElement> =>
  terminalRows().flatMap((row) => {
    const tab = row.querySelector<HTMLElement>('[role="tab"]');
    return tab === null ? [] : [tab];
  });

const selectedTabIndex = (): number =>
  tabButtons().findIndex((tab) => tab.getAttribute('aria-selected') === 'true');

const focusSelectedTab = (): HTMLElement => {
  const tab = tabButtons()[selectedTabIndex()];
  if (tab === undefined) {
    throw new Error('The terminal strip has no selected tab');
  }
  tab.focus();
  return tab;
};

const openTwoTerminalTabs = async (): Promise<void> => {
  await openTerminalPage();
  await screen.findByRole('heading', { name: 'No terminal yet' });
  await pressed('terminal.newHere', document.body);
  await waitFor(() => expect(terminalRows().length).toBe(1));
  const first = tabButtons()[0];
  if (first === undefined) {
    throw new Error('The first terminal has no tab');
  }
  first.focus();
  await pressed('terminal.newTab', first);
  await waitFor(() => expect(terminalRows().length).toBe(2));
};

const movesPutAway: Array<string> = [];

const moveRow = (id: string): Element | null =>
  document.querySelector(`[data-central-column] [data-move="${id}"]`);

const moveInFront = async (): Promise<string> => {
  const move = await waitFor(() =>
    requireValue({ value: document.querySelector('[data-central-column] [data-move-primary]') }),
  );
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  return requireValue({ value: move.getAttribute('data-move') });
};

export const SESSION_KEY_ROWS: ReadonlyArray<Row> = [
  keyRow({
    id: 'terminal.prevTab',
    note: 'with focus in the tab strip the session chord moves between terminal tabs instead',
    open: async () => {
      await openTwoTerminalTabs();
      await pressed('terminal.prevTab', focusSelectedTab());
    },
    lands: async () => waitFor(() => expect(selectedTabIndex()).toBe(0)),
  }),
  keyRow({
    id: 'terminal.nextTab',
    open: async () => {
      await openTwoTerminalTabs();
      await pressed('terminal.prevTab', focusSelectedTab());
      await waitFor(() => expect(selectedTabIndex()).toBe(0));
      await pressed('terminal.nextTab', focusSelectedTab());
    },
    lands: async () => waitFor(() => expect(selectedTabIndex()).toBe(1)),
  }),
  keyRow({
    id: 'terminal.tab1',
    also: [
      'terminal.tab2',
      'terminal.tab3',
      'terminal.tab4',
      'terminal.tab5',
      'terminal.tab6',
      'terminal.tab7',
      'terminal.tab8',
      'terminal.tab9',
    ],
    note: 'a digit past the last tab leaves the selection where it is',
    open: async () => {
      await openTwoTerminalTabs();
      await pressed('terminal.tab1', document.body);
      await waitFor(() => expect(selectedTabIndex()).toBe(0));
      await pressed('terminal.tab2', document.body);
      await waitFor(() => expect(selectedTabIndex()).toBe(1));
      for (const id of [
        'terminal.tab3',
        'terminal.tab4',
        'terminal.tab5',
        'terminal.tab6',
        'terminal.tab7',
        'terminal.tab8',
        'terminal.tab9',
      ] as const) {
        await pressed(id, document.body);
      }
      await pressed('terminal.tab1', document.body);
    },
    lands: async () => waitFor(() => expect(selectedTabIndex()).toBe(0)),
  }),
  keyRow({
    id: 'terminal.renameTab',
    open: async () => {
      await openTwoTerminalTabs();
      await pressed('terminal.renameTab', focusSelectedTab());
    },
    lands: async () => {
      expect(await screen.findByRole('textbox', { name: /^Rename / })).toBeDefined();
    },
  }),
  keyRow({
    id: 'terminal.newTab',
    open: async () => {
      await openTerminalPage();
      await screen.findByRole('heading', { name: 'No terminal yet' });
      const [newTerminal] = screen
        .getAllByRole('button', { name: /^New terminal$/ })
        .filter((button) => button.closest('[data-shell-rail]') === null);
      if (newTerminal === undefined) {
        throw new Error('The empty terminal page has no New terminal button');
      }
      fireEvent.click(newTerminal);
      await waitFor(() => expect(terminalRows().length).toBeGreaterThan(0));
      const first = terminalRows()[0]?.querySelector<HTMLElement>('[role="tab"]');
      expect(first).toBeDefined();
      requireValue({ value: first }).focus();
      terminalTabCount = terminalRows().length;
      await pressed('terminal.newTab', requireValue({ value: first }));
    },
    lands: async () => waitFor(() => expect(terminalRows().length).toBe(terminalTabCount + 1)),
  }),
  keyRow({
    id: 'diff.fileDown',
    also: ['diff.nextFile'],
    note: 'the bracket key is the same move',
    open: async () => {
      await openDiff();
      await pressed('diff.fileDown', document.body);
      await pressed('diff.nextFile', document.body);
    },
    lands: async () => expect(await activeTreeFile()).toContain('notify.ts'),
  }),
  keyRow({
    id: 'diff.fileUp',
    also: ['diff.previousFile'],
    note: 'the bracket key is the same move',
    open: async () => {
      await openDiff();
      for (const id of [
        'diff.fileDown',
        'diff.fileDown',
        'diff.fileDown',
        'diff.fileUp',
      ] as const) {
        await pressed(id, document.body);
      }
      await pressed('diff.previousFile', document.body);
      await pressed('diff.nextFile', document.body);
    },
    lands: async () => expect(await activeTreeFile()).toContain('notify.ts'),
  }),
  keyRow({
    id: 'diff.nextUnviewed',
    open: async () => {
      await openDiff();
      await pressed('diff.fileDown', document.body);
      await pressed('diff.nextUnviewed', document.body);
    },
    lands: async () => expect(await activeTreeFile()).toContain('notify.ts'),
  }),
  keyRow({
    id: 'diff.markViewed',
    open: async () => {
      await openDiff();
      await pressed('diff.fileDown', document.body);
      await pressed('diff.markViewed', document.body);
    },
    lands: async () => {
      expect(await activeTreeFile()).toContain('notify.ts');
      await visible('navigation', 'Changed files');
      const tree = within(screen.getByRole('navigation', { name: 'Changed files' }));
      expect(tree.getAllByRole('img', { name: 'Viewed' })).toHaveLength(1);
    },
  }),
  keyRow({
    id: 'diff.closeFolder',
    open: async () => {
      await openDiff();
      await pressed('diff.fileDown', document.body);
      await pressed('diff.closeFolder', document.body);
    },
    lands: async () =>
      waitFor(() =>
        expect(
          within(screen.getByRole('navigation', { name: 'Changed files' })).queryByText(
            'ledger.ts',
          ),
        ).toBeNull(),
      ),
  }),
  keyRow({
    id: 'diff.openFolder',
    open: async () => {
      await openDiff();
      await pressed('diff.fileDown', document.body);
      await pressed('diff.closeFolder', document.body);
      await pressed('diff.openFolder', document.body);
    },
    lands: async () => {
      within(screen.getByRole('navigation', { name: 'Changed files' })).getByText('ledger.ts');
    },
  }),
  keyRow({
    id: 'diff.focusTree',
    open: async () => {
      await openDiff();
      await pressed('diff.focusTree', document.body);
    },
    lands: async () =>
      expect(
        screen.getByRole('navigation', { name: 'Changed files' }).contains(document.activeElement),
      ).toBe(true),
  }),
  keyRow({
    id: 'diff.focusFilter',
    also: ['diff.focusFilterAlias'],
    note: 'T is the same action as the slash',
    open: async () => {
      await openDiff();
      await pressed('diff.focusFilterAlias', document.body);
    },
    lands: async () => {
      const field = await screen.findByRole('searchbox', { name: 'Search files' });
      expect(document.activeElement).toBe(field);
      expect(field.hasAttribute('data-diff-filter')).toBe(true);
    },
  }),
  keyRow({
    id: 'session.model',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      await pressed('session.model', composer);
    },
    lands: () => visible('dialog', 'Model routing'),
  }),
  keyRow({
    id: 'session.permissions',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      await pressed('session.permissions', composer);
    },
    lands: () => visible('dialog', 'Edits'),
  }),
  keyRow({
    id: 'composer.newLine',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      fireEvent.change(composer, { target: { value: 'Map the retry budget' } });
      composerKeys.last = pressShortcut({ id: 'composer.newLine', target: composer });
      await settle();
    },
    lands: async () => {
      const composer = await screen.findByRole('textbox', { name: 'Message to the agent' });
      expect(composer).toHaveProperty('value', 'Map the retry budget');
      expect(composerKeys.last?.defaultPrevented).toBe(false);
    },
  }),
  keyRow({
    id: 'composer.send',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      fireEvent.change(composer, { target: { value: 'Map the retry budget' } });
      composerKeys.last = pressShortcut({ id: 'composer.send', target: composer });
      await settle();
    },
    lands: async () => {
      expect(composerKeys.last?.defaultPrevented).toBe(true);
      expect(
        screen
          .getByRole('textbox', { name: 'Message to the agent' })
          .getAttribute('data-prompt-kind'),
      ).toBe('message');
    },
  }),
  keyRow({
    id: 'agent.stop',
    note: 'the first press arms, the second stops',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      const agentId = brandId<AgentId>({ value: standaloneAgent(ctx) });
      stopRequested.length = 0;
      useAppStore.setState({
        agentTurnState: {
          ...useAppStore.getState().agentTurnState,
          [agentId]: {
            kind: 'running',
            runId: brandId<ProviderRunId>({ value: 'run-keys-stop' }),
            startedAt: LATEST_ACTIVITY,
          },
        },
        cancelCurrentTurn: vi.fn(async (_sessionId: unknown, stoppedId: unknown) => {
          stopRequested.push(String(stoppedId));
        }),
      });
      await settle();
      const armed = pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
      expect(armed.defaultPrevented).toBe(true);
      expect(stopRequested).toEqual([]);
      await screen.findByText('Esc again to stop', undefined);
      pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
    },
    lands: async (ctx) => expect(stopRequested).toEqual([standaloneAgent(ctx)]),
  }),
  keyRow({
    id: 'agent.stop',
    note: 'a live agent arms Stop first and the page stays where it is',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      const agentId = brandId<AgentId>({ value: standaloneAgent(ctx) });
      useAppStore.setState({
        agentTurnState: {
          ...useAppStore.getState().agentTurnState,
          [agentId]: {
            kind: 'running',
            runId: brandId<ProviderRunId>({ value: 'run-keys-stop-stays' }),
            startedAt: LATEST_ACTIVITY,
          },
        },
        cancelCurrentTurn: vi.fn(async () => undefined),
      });
      await settle();
      escapePlaceKey.before = placeKeyNow();
      pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
    },
    lands: async () => {
      await screen.findByText('Esc again to stop', undefined);
      expect(placeKeyNow()).toBe(escapePlaceKey.before);
    },
  }),
  keyRow({
    id: 'agent.stop',
    note: 'with text in the box of an idle agent, Esc leaves the box and keeps the text and the page',
    open: async (ctx) => {
      const composer = await openAgentChat(ctx);
      fireEvent.change(composer, { target: { value: 'Check the retry header first' } });
      await settle();
      escapePlaceKey.before = placeKeyNow();
      pressShortcut({ id: 'agent.stop', target: composer });
      await settle();
    },
    lands: async () => {
      const composer = screen.getByRole('textbox', { name: 'Message to the agent' });
      expect(document.activeElement).not.toBe(composer);
      expect(composer instanceof HTMLTextAreaElement ? composer.value : null).toBe(
        'Check the retry header first',
      );
      expect(placeKeyNow()).toBe(escapePlaceKey.before);
    },
  }),
  keyRow({
    id: 'menu.open',
    open: async (ctx) => {
      const row = await sidebarRow(ctx);
      const target = row.querySelector('button') ?? row;
      requireValue({ value: target }).focus();
      await pressed('menu.open', target);
    },
    lands: () => visible('menu', /./),
  }),
  keyRow({
    id: 'session.archive',
    open: async (ctx) => {
      expect(
        dbWrites(/UPDATE sessions/).filter((call) => call.params.includes(ctx.sessionId)),
      ).toHaveLength(0);
      await press('session.archive')();
      expect(screen.queryByRole('dialog', { name: /archive\?$/ })).toBeNull();
    },
    lands: async (ctx) =>
      waitFor(() =>
        expect(
          dbWrites(/archived_at/).filter((call) => call.params.includes(ctx.sessionId)).length,
        ).toBeGreaterThan(0),
      ),
  }),
  keyRow({
    id: 'find.next',
    open: async () => {
      rememberSearch('credit');
      await focusAnchor();
      await pressed('find.next');
    },
    lands: async () => {
      await waitFor(() => expect(findStatus()).not.toBeNull());
      expect(findSummary()).toMatch(/“credit”.*1 of \d+/);
    },
  }),
  keyRow({
    id: 'find.previous',
    open: async () => {
      rememberSearch('credit');
      await focusAnchor();
      await pressed('find.next');
      await waitFor(() => expect(findPosition()).not.toBeNull());
      const first = requireValue({ value: findPosition() });
      await pressed('find.next');
      await waitFor(() => expect(findPosition()?.index).toBe((first.index % first.total) + 1));
      firstFindIndex = first.index;
      await pressed('find.previous');
    },
    lands: async () => waitFor(() => expect(findPosition()?.index).toBe(firstFindIndex)),
  }),
  keyRow({
    id: 'list.dismiss',
    open: async () => {
      await emitTwoNotifications();
      await openPalette(/^Notifications/);
      await visible('button', 'Second alert');
      await pressed('list.next', document.body);
      await pressed('list.dismiss', document.body);
    },
    lands: async () => {
      await waitFor(() => expect(screen.queryByText('Second alert')).toBeNull());
      screen.getByRole('heading', { name: 'First alert' });
    },
  }),
  keyRow({
    id: 'move.notNow',
    also: ['app.undo'],
    note: 'puts the move in front out of the way, and the undo key brings it back',
    open: async () => {
      const id = await moveInFront();
      movesPutAway.push(id);
      await pressed('move.notNow', document.body);
      await waitFor(() => expect(moveRow(id)).toBeNull());
      await pressed('app.undo', document.body);
    },
    lands: async () =>
      waitFor(() => expect(moveRow(requireValue({ value: movesPutAway.at(-1) }))).not.toBeNull()),
  }),
  keyRow({
    id: 'list.open',
    note: 'on the overview, with nothing focused, runs the verb of the move in front',
    open: async () => {
      const id = await moveInFront();
      const verb = requireValue({ value: moveRow(id)?.querySelector('button') });
      movesPutAway.push(verb.textContent ?? '');
      verb.addEventListener('click', () => movesPutAway.push('clicked'), { once: true });
      await pressed('list.open', document.body);
    },
    lands: async () => expect(movesPutAway.at(-1)).toBe('clicked'),
  }),
  keyRow({
    id: 'move.notNow',
    note: 'stays quiet with the keyboard in a terminal',
    open: async () => {
      const id = await moveInFront();
      movesPutAway.push(id);
      const terminal = document.createElement('div');
      terminal.className = 'xterm';
      const input = document.createElement('textarea');
      terminal.append(input);
      document.body.append(terminal);
      input.focus();
      await pressed('move.notNow', input);
      terminal.remove();
    },
    lands: async () => expect(moveRow(requireValue({ value: movesPutAway.at(-1) }))).not.toBeNull(),
  }),
  keyRow({
    id: 'terminal.studio',
    note: 'on the Overview opens the Terminal in the dock beside the page',
    open: async () => {
      await press('terminal.studio')();
    },
    lands: async () => {
      await waitFor(() =>
        expect(
          useAppStore
            .getState()
            .drawerGrid.columns.flat()
            .map((panel) => panel.kind),
        ).toContain('terminal'),
      );
    },
  }),
  keyRow({
    id: 'nav.up',
    note: 'with the Terminal open in the dock goes up to Home, as on the Overview',
    open: async () => {
      await press('terminal.studio')();
      await waitFor(() =>
        expect(useAppStore.getState().drawerGrid.columns.length).toBeGreaterThan(0),
      );
      await press('nav.up')();
    },
    lands: () => heading('Home'),
  }),
  ...SELECTION_KEY_ROWS,
];

type ValueParams<Value> = { readonly value: Value | null | undefined };
const requireValue = <Value,>({ value }: ValueParams<Value>): Value => {
  if (value == null) {
    throw new Error('Missing test value');
  }
  return value;
};

type SqlCall = { readonly sql: string; readonly params: ReadonlyArray<unknown> };
type SqlParams = { readonly value: unknown };
const sqlCall = ({ value }: SqlParams): SqlCall => {
  if (!isRecord(value) || typeof value.sql !== 'string' || !Array.isArray(value.params)) {
    throw new Error('Missing SQL call');
  }
  return { sql: value.sql, params: value.params };
};
