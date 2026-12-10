import { expect } from 'vitest';
import { waitFor } from '@testing-library/react';
import { DOCK_FOCUS_DETAIL, DOCK_FOCUS_PAGE } from '@goodboy/ui';
import { panelFocusKeyOf } from '../../../store/slices/drawer/panelFocusKeyOf';
import { selectOpenDrawer } from '../../../store/slices/drawer/selectOpenDrawer';
import { focusShellPanel } from '../../../shared/shellFocus/focusShellPanel';
import { shellPanelsOf } from '../../../store/slices/drawer/shellPanelsOf';
import { pressShortcut } from '../../helpers/pressKey';
import { settle, useAppStore, WAIT, type Ctx, type Row } from './harness';

const focusedPanel = (): string =>
  panelFocusKeyOf({ panels: shellPanelsOf({ state: useAppStore.getState() }) });

export const PANEL_KEY_ROWS: ReadonlyArray<Row> = [
  {
    name: 'key stage.focusNext and stage.focusPrevious move the focus between two sessions side by side',
    covers: ['key:stage.focusNext', 'key:stage.focusPrevious'],
    open: async ({ sessionId }: Ctx) => {
      const state = useAppStore.getState();
      const workspaceId = state.currentWorkspaceId;
      const other = state.sessions.find((session) => session.id !== sessionId);
      if (workspaceId === null || other === undefined) {
        throw new Error('the seeded world has no second session');
      }
      useAppStore.setState({
        shellStage: {
          ...state.shellStage,
          [workspaceId]: {
            kind: 'split',
            axis: 'row',
            weights: [0.5, 0.5],
            children: [
              { kind: 'leaf', id: sessionId },
              { kind: 'leaf', id: other.id },
            ],
          },
        },
      });
      await settle();
      await waitFor(
        () => expect(document.querySelectorAll('[data-pane-cell]')).toHaveLength(2),
        WAIT,
      );
    },
    lands: async ({ sessionId }: Ctx) => {
      pressShortcut({ id: 'stage.focusNext' });
      await waitFor(
        () => expect(useAppStore.getState().currentSessionId).not.toBe(sessionId),
        WAIT,
      );

      pressShortcut({ id: 'stage.focusPrevious' });
      await waitFor(() => expect(useAppStore.getState().currentSessionId).toBe(sessionId), WAIT);
    },
  },
  {
    name: 'key panel.focusNext steps the focus from the open drawer to the page, panel.focusPrevious steps it back',
    covers: ['key:panel.focusNext', 'key:panel.focusPrevious'],
    open: async ({ sessionId }: Ctx) => {
      useAppStore.getState().openDrawer({
        kind: 'conversation',
        sessionId,
        payload: { threadId: 'thread-harborline' },
      });
      await settle();
      await waitFor(
        () => expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('conversation'),
        WAIT,
      );
      await waitFor(
        () =>
          expect(document.querySelector(`[data-dock-focus="${DOCK_FOCUS_DETAIL}"]`)).not.toBeNull(),
        WAIT,
      );
    },
    lands: async () => {
      expect(focusedPanel()).toBe(DOCK_FOCUS_DETAIL);

      pressShortcut({ id: 'panel.focusNext' });
      await settle();
      await waitFor(() => expect(focusedPanel()).toBe(DOCK_FOCUS_PAGE), WAIT);

      pressShortcut({ id: 'panel.focusPrevious' });
      await settle();
      await waitFor(() => expect(focusedPanel()).toBe(DOCK_FOCUS_DETAIL), WAIT);
    },
  },
  {
    name: 'key dock.maximize maximizes the panel that has the focus, and restores it on the next press',
    covers: ['key:dock.maximize'],
    open: async () => {
      useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
      await settle();
      await waitFor(
        () => expect(document.querySelector('[data-dock-pane="browser"]')).not.toBeNull(),
        WAIT,
      );
      focusShellPanel({ key: 'browser' });
    },
    lands: async () => {
      pressShortcut({ id: 'dock.maximize' });
      await waitFor(() => expect(useAppStore.getState().maximizedDock).toBe('browser'), WAIT);

      pressShortcut({ id: 'dock.maximize' });
      await waitFor(() => expect(useAppStore.getState().maximizedDock ?? null).toBeNull(), WAIT);
    },
  },
];
