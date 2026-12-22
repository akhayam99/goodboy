import { Maximize, PanelBottom, PanelLeft, PanelRight, X } from '@goodboy/ui/icons';
import type { PaneSide } from '@goodboy/ui';
import { closeSessionCell } from '../../../shared/navigation/closeSessionCell';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { openSessionBeside } from '../../../shared/navigation/openSessionBeside';
import type { ActionDefinition } from '../types';
import type { SessionFacts } from './session';

type MoveParams = {
  readonly id: string;
  readonly label: string;
  readonly side: PaneSide;
  readonly icon: ActionDefinition<SessionFacts>['icon'];
};

const moveActionOf = ({ id, label, side, icon }: MoveParams): ActionDefinition<SessionFacts> => ({
  id,
  label,
  icon,
  group: 'act',
  placement: 'palette',
  when: ({ facts }) => facts.stageMoves.includes(side),
  run: async ({ facts, env }) => {
    const state = env.getState();
    const workspaceId = state.currentWorkspaceId;
    if (workspaceId === null) {
      return;
    }
    const outcome = await state.moveStageCell({ workspaceId, sessionId: facts.sessionId, side });
    noteStageOutcome({ workspaceId, outcome });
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
        state.setStageMaximized({
          workspaceId: state.currentWorkspaceId,
          sessionId: facts.sessionId,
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
