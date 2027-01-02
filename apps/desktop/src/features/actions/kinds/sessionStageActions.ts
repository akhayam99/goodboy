import { LayoutGrid, Maximize, PanelBottom, PanelLeft, PanelRight, X } from '@goodboy/ui/icons';
import { type PaneSide } from '@goodboy/ui';
import { PANE_SIDE_WORDS } from '@goodboy/ui/pane-grid';
import { closeSessionCell } from '../../../shared/navigation/closeSessionCell';
import { focusStageSession } from '../../../shared/navigation/focusStageSession';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { openSessionBeside } from '../../../shared/navigation/openSessionBeside';
import type { ActionDefinition, ActionEnv } from '../types';
import type { SessionFacts } from './session';

type MoveParams = {
  readonly id: string;
  readonly label: string;
  readonly side: PaneSide;
  readonly icon: ActionDefinition<SessionFacts>['icon'];
};

type MoveCellParams = {
  readonly facts: SessionFacts;
  readonly env: ActionEnv;
  readonly side: PaneSide;
};

const moveCell = async ({ facts, env, side }: MoveCellParams): Promise<void> => {
  const state = env.getState();
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return;
  }
  const outcome = await state.moveStageCell({ workspaceId, viewId: facts.sessionId, side });
  noteStageOutcome({ workspaceId, outcome });
};

const moveActionOf = ({ id, label, side, icon }: MoveParams): ActionDefinition<SessionFacts> => ({
  id,
  label,
  icon,
  group: 'act',
  placement: 'palette',
  when: ({ facts }) => facts.stageMoves.includes(side),
  run: async ({ facts, env }) => {
    await moveCell({ facts, env, side });
  },
});

export const SESSION_STAGE_ACTIONS: ReadonlyArray<ActionDefinition<SessionFacts>> = [
  {
    id: 'session.openBeside',
    label: 'Open beside',
    icon: PanelRight,
    group: 'open',
    when: ({ facts }) => facts.canOpenBeside,
    run: async ({ facts }) => {
      await openSessionBeside({ sessionId: facts.sessionId });
    },
  },
  {
    id: 'session.move',
    label: 'Move',
    icon: LayoutGrid,
    group: 'act',
    when: ({ facts }) => facts.stageMoves.length > 0,
    choices: ({ facts }) =>
      facts.stageMoves.map((side) => ({
        id: side,
        label: PANE_SIDE_WORDS[side],
        isCurrent: false,
      })),
    run: async ({ facts, env, choice }) => {
      const side = facts.stageMoves.find((candidate) => candidate === choice);
      if (side !== undefined) {
        await moveCell({ facts, env, side });
      }
    },
  },
  moveActionOf({
    id: 'session.moveLeft',
    label: 'Move left',
    side: 'left',
    icon: PanelLeft,
  }),
  moveActionOf({
    id: 'session.moveRight',
    label: 'Move right',
    side: 'right',
    icon: PanelRight,
  }),
  moveActionOf({
    id: 'session.moveAbove',
    label: 'Move to the top',
    side: 'top',
    icon: PanelBottom,
  }),
  moveActionOf({
    id: 'session.moveBelow',
    label: 'Move to the bottom',
    side: 'bottom',
    icon: PanelBottom,
  }),
  {
    id: 'session.maximize',
    label: 'Maximize',
    icon: Maximize,
    group: 'act',
    placement: 'palette',
    shortcut: 'dock.maximize',
    when: ({ facts }) => facts.isOnStage && !facts.isMaximized,
    run: ({ facts, env }) => {
      const state = env.getState();
      if (state.currentWorkspaceId !== null) {
        focusStageSession({ sessionId: facts.sessionId });
        state.setStageMaximized({
          workspaceId: state.currentWorkspaceId,
          viewId: facts.sessionId,
        });
      }
    },
  },
  {
    id: 'session.closePane',
    label: 'Close pane',
    icon: X,
    group: 'act',
    placement: 'palette',
    shortcut: 'slot.close',
    when: ({ facts }) => facts.isOnStage,
    run: ({ facts }) => closeSessionCell({ sessionId: facts.sessionId }),
  },
];
