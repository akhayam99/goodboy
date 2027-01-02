import type { PaneSide } from '@goodboy/ui';
import { PANE_SIDE_WORDS } from '@goodboy/ui/pane-grid';
import { ArrowRight, LayoutGrid, Maximize, PanelRight } from '@goodboy/ui/icons';
import { focusStagePlace } from '../../../shared/navigation/focusStagePlace';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { openDestination } from '../../../shared/navigation/openDestination';
import { openViewBeside } from '../../../shared/navigation/openViewBeside';
import { selectCanOpenPlaceBeside } from '../../../shared/navigation/selectCanOpenPlaceBeside';
import { selectStageViewIds } from '../../../shared/navigation/selectStageViewIds';
import { stageMovesOf } from '../../../shared/navigation/stageMovesOf';
import { stagePlaceDestinationOf } from '../../../shared/navigation/stagePlaceDestinationOf';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';
import type { ObjectKindDefinition, StagePlaceActionTarget } from '../types';

export type StagePlaceFacts = {
  readonly placeId: StagePlaceId;
  readonly canOpenBeside: boolean;
  readonly isOnStage: boolean;
  readonly moves: ReadonlyArray<PaneSide>;
};

export const STAGE_PLACE_KIND: ObjectKindDefinition<StagePlaceActionTarget, StagePlaceFacts> = {
  noun: 'page',
  facts: ({ state, target: { placeId } }) => ({
    placeId,
    canOpenBeside: selectCanOpenPlaceBeside({ state, placeId }),
    isOnStage: selectStageViewIds({ state }).includes(placeId),
    moves: stageMovesOf({ state, id: placeId }),
  }),
  actions: [
    {
      id: 'place.open',
      label: 'Open',
      icon: ArrowRight,
      group: 'open',
      when: ({ facts }) => facts.canOpenBeside,
      run: ({ facts }) =>
        openDestination({ id: stagePlaceDestinationOf({ placeId: facts.placeId }) }),
    },
    {
      id: 'place.openBeside',
      label: 'Open beside',
      icon: PanelRight,
      group: 'open',
      when: ({ facts }) => facts.canOpenBeside,
      pendingLabel: () => 'Opening…',
      run: async ({ facts }) => {
        await openViewBeside({ viewId: facts.placeId });
      },
    },
    {
      id: 'place.move',
      label: 'Move',
      icon: LayoutGrid,
      group: 'act',
      when: ({ facts }) => facts.moves.length > 0,
      pendingLabel: () => 'Moving…',
      choices: ({ facts }) =>
        facts.moves.map((side) => ({
          id: side,
          label: PANE_SIDE_WORDS[side],
          isCurrent: false,
        })),
      run: async ({ facts, env, choice }) => {
        const state = env.getState();
        const workspaceId = state.currentWorkspaceId;
        const side = facts.moves.find((candidate) => candidate === choice);
        if (workspaceId === null || side === undefined) {
          return;
        }
        const outcome = await state.moveStageCell({ workspaceId, viewId: facts.placeId, side });
        noteStageOutcome({ workspaceId, outcome });
      },
    },
    {
      id: 'place.maximize',
      label: 'Maximize',
      icon: Maximize,
      group: 'act',
      shortcut: 'dock.maximize',
      when: ({ facts }) => facts.isOnStage,
      run: ({ facts, env }) => {
        const state = env.getState();
        if (state.currentWorkspaceId === null) {
          return;
        }
        focusStagePlace({ placeId: facts.placeId });
        state.setStageMaximized({
          workspaceId: state.currentWorkspaceId,
          viewId: facts.placeId,
        });
      },
    },
  ],
};
