import { expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { selectOpenDrawer } from '../../../store/slices/drawer/selectOpenDrawer';
import { sessionTerminalOwner } from '../../../store/slices/terminal/terminalOwner';
import { pressShortcut } from '../../helpers/pressKey';
import { openLens } from '../../../features/session/openLens';
import { branchPlace } from '../../../store';
import { type Ctx, type Row, WAIT, branchPageReady, lens, settle, useAppStore } from './harness';

const DRAFT = 'why is the build red on payments-api';

const composer = (): Promise<HTMLTextAreaElement> =>
  screen.findByRole('textbox', { name: 'Ask about this session' }) as Promise<HTMLTextAreaElement>;

const pressEscape = async (): Promise<void> => {
  await userEvent.setup().keyboard('{Escape}');
  await settle();
};

const openedKind = (): string | null => selectOpenDrawer(useAppStore.getState())?.kind ?? null;

const openTranscriptDrawer = async ({ sessionId }: Ctx): Promise<void> => {
  const agent = (useAppStore.getState().sessionPhaseRuns[sessionId] ?? []).find(
    (candidate) => candidate.workflowRunId == null && candidate.deletedAt == null,
  );
  if (agent === undefined) {
    throw new Error('the seeded session has no standalone agent');
  }
  useAppStore
    .getState()
    .openDrawer({ kind: 'transcript', sessionId, payload: { agentId: agent.id } });
  await settle();
  await waitFor(() => expect(openedKind()).toBe('transcript'), WAIT);
};

const openReportOverTranscript = async (ctx: Ctx): Promise<void> => {
  await openTranscriptDrawer(ctx);
  useAppStore
    .getState()
    .openDrawer({ kind: 'new', sessionId: ctx.sessionId, payload: { form: 'report' } });
  await settle();
  await waitFor(() => expect(openedKind()).toBe('new'), WAIT);
};

export const DRAWER_CHROME_ROWS: ReadonlyArray<Row> = [
  {
    name: 'slot: a drawer opened over another shows no back button, Esc closes it',
    covers: ['openDrawer', 'closeDrawer'],
    open: openReportOverTranscript,
    lands: async () => {
      expect(screen.queryByRole('button', { name: /^Back to / })).toBeNull();

      await pressEscape();
      await waitFor(() => expect(openedKind()).toBeNull(), WAIT);
    },
  },
  {
    name: 'slot: ⌘⇧W closes the top of the slot',
    covers: ['key:slot.close', 'closeDrawer'],
    open: openReportOverTranscript,
    lands: async () => {
      pressShortcut({ id: 'slot.close' });
      await settle();
      await waitFor(() => expect(openedKind()).toBeNull(), WAIT);
    },
  },
  {
    name: 'ask draft: type, change tab, the pane stays; close it, ⌘L brings the draft back',
    covers: ['key:ask.open', 'openAsk', 'closeAsk'],
    open: async () => {
      pressShortcut({ id: 'ask.open' });
      await settle();
      const field = await composer();
      await waitFor(() => expect(document.activeElement).toBe(field), WAIT);
      fireEvent.change(field, { target: { value: DRAFT } });
      await settle();
      expect(field.value).toBe(DRAFT);
    },
    lands: async (ctx) => {
      openLens({ sessionId: ctx.sessionId, lens: 'workflows' });
      await settle();
      expect(openedKind()).toBe('ask');
      expect((await composer()).value).toBe(DRAFT);

      await userEvent.setup().click(
        within(screen.getByRole('region', { name: 'Ask' })).getByRole('button', {
          name: 'Close',
        }),
      );
      await settle();
      expect(screen.queryByRole('textbox', { name: 'Ask about this session' })).toBeNull();

      pressShortcut({ id: 'ask.open' });
      await settle();
      const reopened = await composer();
      expect(reopened.value).toBe(DRAFT);
      await waitFor(() => expect(document.activeElement).toBe(reopened), WAIT);
    },
  },
  {
    name: 'dock: dropping a terminal card on the dock opens it in the grid',
    covers: ['openDockTool'],
    open: async ({ sessionId }) => {
      const terminalId = useAppStore
        .getState()
        .addTerminalTab({ owner: sessionTerminalOwner({ sessionId }), cwd: null });
      const workspaceId = useAppStore.getState().currentWorkspaceId;
      if (workspaceId === null) {
        throw new Error('no workspace');
      }
      const isOpened = await useAppStore.getState().openDockTool({
        workspaceId,
        request: { kind: 'terminal', sessionId, payload: { terminalId } },
        target: { at: 'bottom', index: 0 },
      });
      expect(isOpened).toBe(true);
      await settle();
    },
    lands: async () => {
      await waitFor(
        () =>
          expect(
            (useAppStore.getState().drawerGrid?.columns ?? []).flat().map((panel) => panel.kind),
          ).toContain('terminal'),
        WAIT,
      );
    },
  },
  {
    name: 'Esc on the branch page goes back and lands on the session Overview',
    covers: ['navigate', 'backInSession'],
    open: async ({ sessionId }) => {
      useAppStore.getState().navigate({ to: branchPlace({ sessionId }) });
      await settle();
      await branchPageReady();
      await pressEscape();
    },
    lands: lens(null),
  },
];
