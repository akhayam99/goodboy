import { useCallback, useEffect } from 'react';
import { paneFitSentenceOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { sessionById } from '../../../../../../store/slices/sessions/sessionIndex';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { ActivityRunScene } from '../../ActivityRunScene';
import { SESSION } from '../../activityRunSeed';
import { cloneSessionSeed } from './cloneSessionSeed';
import { SceneMainRegion } from './SceneMainRegion';
import { StageDragPreview } from './StageDragPreview';
import { StageGuestDragPreview } from './StageGuestDragPreview';
import { STAGE_SIBLING_IDS, treeOfLayout, type StageSplitLayout } from './stageSplitTrees';

type Props = {
  readonly layout: StageSplitLayout;
  readonly theme: 'dark' | 'light';
};

const PINNED_IDS = [...STAGE_SIBLING_IDS, 'mock-run-sibling-payout-speed'] as const;
const PLACED_DRAGGED_ID = 'mock-run-sibling-rate-limit';
const SIDEBAR_DRAGGED_ID = 'mock-run-sibling-payout-speed';
const CLOSE_UNDO_ID = 'stage-split-close-undo';

const renderMain = () => <SceneMainRegion />;

export const StageSplitScene = ({ layout, theme }: Props) => {
  useEffect(() => {
    applyDocumentTheme({ theme });
  }, [theme]);
  const seed = useCallback(() => {
    const workspaceId = SESSION.workspaceId;
    STAGE_SIBLING_IDS.forEach((id) => {
      const goal = sessionById(useAppStore.getState().sessions, id)?.goal;
      cloneSessionSeed({
        fromId: SESSION.id,
        toId: brandId<SessionId>({ value: id }),
        goal: goal ?? id,
      });
    });
    const tree = treeOfLayout({ layout, firstId: SESSION.id });
    const state = useAppStore.getState();
    useAppStore.setState({
      navigate: useAppStore.getInitialState().navigate,
      currentSessionId: SESSION.id,
      sessionPins: {
        ...state.sessionPins,
        [workspaceId]: PINNED_IDS.map((id, index) => ({
          id: brandId<SessionId>({ value: id }),
          at: index + 1,
        })),
      },
      shellStage: { ...state.shellStage, [workspaceId]: tree },
      shellStageNotice: {
        ...state.shellStageNotice,
        [workspaceId]:
          layout === 'noRoom' || layout === 'narrow'
            ? paneFitSentenceOf({
                fit: layout === 'noRoom' ? 'columnFull' : 'narrow',
                isTerminalOpen: false,
                isSidebarShown: true,
              })
            : null,
      },
    });
    if (layout === 'close' && !state.undoStack.some((entry) => entry.id === CLOSE_UNDO_ID)) {
      state.undoable({
        id: CLOSE_UNDO_ID,
        title: 'Closed the pane',
        message: 'Payout delay notice keeps running',
        undo: async () => true,
      });
    }
  }, [layout]);
  return (
    <>
      <ActivityRunScene onSeeded={seed} isPageFollowed renderMain={renderMain} />
      {layout === 'drag' || layout === 'center' ? (
        <StageDragPreview
          at={layout === 'center' ? 'middle' : 'edge'}
          draggedId={PLACED_DRAGGED_ID}
        />
      ) : null}
      {layout === 'guestBetween' || layout === 'guestFoot' ? (
        <StageGuestDragPreview at={layout === 'guestFoot' ? 'foot' : 'between'} />
      ) : null}
      {layout === 'makeRoom' ? <StageDragPreview at="slot" draggedId={SIDEBAR_DRAGGED_ID} /> : null}
    </>
  );
};
