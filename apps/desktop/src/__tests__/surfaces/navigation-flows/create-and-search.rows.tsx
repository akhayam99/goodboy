import { expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { startFooterOf } from '../../helpers/startFooterOf';
import { hasWorkflowControl } from '../../helpers/startWorkflowOf';
import type { AgentId, IsoDateTime, MountId, SearchHit } from '@goodboy/types';
import { STORY_NOW } from '../../../store/storyHarness';
import { CONTEXT_ROWS } from '../../../store/slices/contextDrawer/contextRows';
import { captureWindowLocation } from '../../../store/slices/navigation/captureWindowLocation';
import { currentPlatform } from '../../../shared/platform';
import {
  type Ctx,
  type Row,
  WAIT,
  both,
  studio,
  branchTab,
  click,
  clickButton,
  findBackArrow,
  openWorktreeEntry,
  lens,
  openBranchFiles,
  settle,
  useAppStore,
  visible,
} from './harness';

const pressSearchEverything = async (): Promise<void> => {
  const isMac = currentPlatform() === 'darwin';
  fireEvent.keyDown(window, {
    code: 'KeyF',
    metaKey: isMac,
    ctrlKey: !isMac,
    shiftKey: true,
  });
  await settle();
};

type SearchHitParams = {
  readonly ctx: Ctx;
  readonly overrides: Partial<SearchHit>;
};

const searchHit = ({ ctx, overrides }: SearchHitParams): SearchHit => ({
  docId: `${overrides.kind ?? 'session'}:hit`,
  kind: 'session',
  refId: 'hit',
  workspaceId: useAppStore.getState().currentWorkspaceId,
  sessionId: ctx.sessionId,
  sessionTitle: 'Stop retried webhooks',
  agentId: null,
  agentName: null,
  mountId: null,
  provider: null,
  container: null,
  status: null,
  ordinal: null,
  url: null,
  isArchived: false,
  occurredAt: STORY_NOW as IsoDateTime,
  title: [{ text: 'Retried webhook ledger', isMatch: false }],
  snippet: [{ text: 'ledger', isMatch: true }],
  ...overrides,
});

type SearchJumpParams = {
  readonly ctx: Ctx;
  readonly overrides: (ctx: Ctx) => Partial<SearchHit>;
};

const searchAndOpen = async ({ ctx, overrides }: SearchJumpParams): Promise<void> => {
  const hit = searchHit({ ctx, overrides: overrides(ctx) });
  useAppStore.setState({ runSearch: async () => [hit] } as never);
  await pressSearchEverything();
  const input = await screen.findByRole('combobox', { name: 'Search' });
  fireEvent.change(input, { target: { value: 'ledger' } });
  await settle(8);
  fireEvent.keyDown(input, { key: 'Enter' });
  await settle(6);
};

const firstMountId = (ctx: Ctx): MountId =>
  useAppStore.getState().sessionMounts[ctx.sessionId]?.[0]?.id ?? ('none' as MountId);

const SEARCH_JUMPS: ReadonlyArray<{
  readonly kind: string;
  readonly action?: string;
  readonly overrides: (ctx: Ctx) => Partial<SearchHit>;
  readonly lands: (ctx: Ctx) => Promise<void>;
}> = [
  { kind: 'session', overrides: () => ({ kind: 'session' }), lands: lens(null) },
  {
    kind: 'message',
    overrides: () => ({ kind: 'message', agentId: 'agent-gone' as AgentId, status: 'user' }),
    lands: lens('workflows'),
  },
  {
    kind: 'plan',
    action: 'openDrawer',
    overrides: () => ({ kind: 'plan', refId: 'plan-1' }),
    lands: async (ctx) => {
      await waitFor(
        () =>
          expect(useAppStore.getState().drawer).toMatchObject({
            kind: 'artifact-document',
            sessionId: ctx.sessionId,
            payload: { artifactId: 'plan-1', revision: null },
          }),
        WAIT,
      );
    },
  },
  {
    kind: 'report',
    action: 'openDrawer',
    overrides: () => ({ kind: 'report', refId: 'report-1' }),
    lands: async (ctx) => {
      await waitFor(
        () =>
          expect(useAppStore.getState().drawer).toMatchObject({
            kind: 'artifact-document',
            sessionId: ctx.sessionId,
            payload: { artifactId: 'report-1', revision: null },
          }),
        WAIT,
      );
    },
  },
  {
    kind: 'decision',
    overrides: () => ({ kind: 'decision', ordinal: 1 }),
    lands: async (ctx) => {
      await lens('context')(ctx);
      expect(useAppStore.getState().drawer).toBeNull();
      await waitFor(
        () =>
          expect(
            captureWindowLocation({ state: useAppStore.getState() }).focus.returnRows,
          ).toMatchObject({
            [CONTEXT_ROWS.section]: 'decisions',
            [CONTEXT_ROWS.highlight]: '1',
          }),
        WAIT,
      );
    },
  },
  {
    kind: 'question',
    overrides: () => ({ kind: 'question', refId: 'q-1' }),
    lands: lens(null),
  },
  { kind: 'pr', overrides: () => ({ kind: 'pr' }), lands: branchTab('pr') },
  {
    kind: 'comment',
    overrides: (ctx) => {
      const mount = useAppStore.getState().sessionMounts[ctx.sessionId]?.[0];
      useAppStore.setState((state) => ({
        diffComments: {
          ...state.diffComments,
          [ctx.sessionId]: [
            {
              id: 'c-1',
              sessionId: ctx.sessionId,
              filePath: 'src/ledger.ts',
              body: 'Guard the batch',
              status: 'open',
              authorKind: 'user',
              createdAt: STORY_NOW as IsoDateTime,
              ...(mount === undefined ? {} : { projectId: mount.projectId, branch: mount.branch }),
            },
          ],
        },
      }));
      return { kind: 'comment', refId: 'c-1' };
    },
    lands: async (ctx) => {
      await branchTab('comments')(ctx);
      expect(useAppStore.getState().drawer).toBeNull();
    },
  },
  {
    kind: 'workflow',
    overrides: () => {
      const state = useAppStore.getState();
      const workspaceId = state.currentWorkspaceId;
      const first = workspaceId === null ? undefined : state.phaseTemplates[workspaceId]?.[0];
      return { kind: 'workflow', sessionId: null, refId: first?.id ?? 'workflow-none' };
    },
    lands: both(
      () => studio('Workspace'),
      () => visible('tab', 'Workflows'),
    ),
  },
  {
    kind: 'branch',
    overrides: (ctx) => ({ kind: 'branch', mountId: firstMountId(ctx), status: 'attached' }),
    lands: branchTab('files'),
  },
];

export const CREATE_AND_SEARCH_ROWS: ReadonlyArray<Row> = [
  {
    name: 'worktree level: the Files entry opens the branch diff',
    covers: ['lens:branch'],
    open: () => openWorktreeEntry(/^Changes/),
    lands: branchTab('files'),
  },
  ...(['Report', 'Wireframe'] as const).map((kind): Row => ({
    name: `new drawer: write ${kind.toLowerCase()}`,
    covers: ['openArtifactCreation'],
    open: async (ctx) => {
      useAppStore.getState().openArtifactCreation({
        sessionId: ctx.sessionId,
        kind: kind === 'Report' ? 'report' : 'wireframe',
        workflowRunId: null,
      });
      await settle();
    },
    lands: async () => {
      const drawer = await screen.findByRole('region', {
        name: kind === 'Report' ? 'Write a report' : 'Draw a wireframe',
      });
      await within(drawer).findByTestId('artifact-brief', {}, WAIT);
    },
  })),
  {
    name: 'overview: New opens its menu, and Start a run opens the field on Runs',
    covers: ['overview.new'],
    open: async () => {
      await clickButton(/^New in this session$/);
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Start…' }));
      await settle();
    },
    lands: async () => {
      expect(await screen.findByRole('textbox', { name: 'Start a run' }, WAIT)).toBeDefined();
      expect(screen.queryByRole('region', { name: 'Run a workflow' })).toBeNull();
      expect(screen.queryByRole('tablist', { name: 'Plan' })).toBeNull();
      expect(hasWorkflowControl()).toBe(false);
      const settings = startFooterOf();
      settings.getByRole('button', { name: /^Initiative level \d/ });
      expect(settings.queryByRole('combobox', { name: 'Projects' })).toBeNull();
    },
  },
  {
    name: 'search: Cmd+Shift+F opens search scoped to the session',
    covers: ['search.open'],
    open: () => pressSearchEverything(),
    lands: async () => {
      await visible('dialog', 'Search');
      expect(await screen.findByText('In session')).toBeDefined();
    },
  },
  {
    name: 'search: Cmd+F opens the find bar for the page',
    covers: ['openViewFind'],
    open: async () => {
      const isMac = currentPlatform() === 'darwin';
      fireEvent.keyDown(window, { code: 'KeyF', metaKey: isMac, ctrlKey: !isMac });
      await settle();
    },
    lands: async () => {
      expect(await screen.findByRole('search', { name: 'Find in view' })).toBeDefined();
    },
  },
  ...SEARCH_JUMPS.map((jump): Row => ({
    name: `search: a ${jump.kind} hit lands in context`,
    covers: [
      jump.action ?? (jump.kind === 'workflow' ? 'navigate' : 'navigate'),
      `search:${jump.kind}`,
    ],
    open: (ctx) => searchAndOpen({ ctx, overrides: jump.overrides }),
    lands: jump.lands,
  })),
  {
    name: 'back arrow history menu jumps to an entry',
    covers: ['goToHistory'],
    open: async () => {
      await openBranchFiles();
      fireEvent.contextMenu(await findBackArrow());
      await settle();
      const entries = await screen.findAllByRole('menuitemradio');
      const target = entries.find((entry) => entry.getAttribute('aria-checked') !== 'true');
      if (target === undefined) {
        throw new Error('the history menu has no other entry');
      }
      await click(target);
    },
    lands: async (ctx) => {
      await waitFor(
        () =>
          expect(['context', null]).toContain(
            useAppStore.getState().activeLens[ctx.sessionId] ?? null,
          ),
        WAIT,
      );
    },
  },
];
