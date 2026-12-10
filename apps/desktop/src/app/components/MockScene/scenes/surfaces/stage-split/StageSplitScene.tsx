import { useCallback, useEffect } from 'react';
import { paneFitSentenceOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { StageGrid } from '../../../../MainRegion/stage/StageGrid';
import { SessionWorkspace } from '../../../../../../features/session/components/SessionWorkspace';
import { ActivityRunScene } from '../../ActivityRunScene';
import { SESSION } from '../../activityRunSeed';
import { StageDragPreview } from './StageDragPreview';
import { treeOfLayout, type StageSplitLayout } from './stageSplitTrees';

type Props = {
  readonly layout: StageSplitLayout;
  readonly theme: 'dark' | 'light';
};

type MainParams = {
  readonly session: typeof SESSION;
};

type SurfaceParams = {
  readonly sessionId: SessionId;
};

export const StageSplitScene = ({ layout, theme }: Props) => {
  useEffect(() => {
    applyDocumentTheme({ theme });
  }, [theme]);
  const seed = useCallback(() => {
    const tree = treeOfLayout({ layout, firstId: SESSION.id });
    const state = useAppStore.getState();
    useAppStore.setState({
      currentSessionId: SESSION.id,
      shellStage: { ...state.shellStage, [SESSION.workspaceId]: tree },
      shellStageNotice: {
        ...state.shellStageNotice,
        [SESSION.workspaceId]:
          layout === 'noRoom' || layout === 'narrow'
            ? paneFitSentenceOf({ fit: layout === 'noRoom' ? 'columnFull' : 'narrow' })
            : null,
      },
    });
    if (layout === 'close') {
      state.undoable({
        message: 'Payout delay notice keeps running',
        isCurrent: () => true,
        undo: async () => true,
      });
    }
  }, [layout]);
  const renderMain = useCallback(
    ({ session }: MainParams) => {
      const tree = useAppStore.getState().shellStage[session.workspaceId] ?? null;
      if (tree === null) {
        return (
          <div className="relative h-full w-full">
            <SessionWorkspace session={session} />
          </div>
        );
      }
      return (
        <div data-scene-stage="" className="relative h-full w-full">
          <StageGrid
            workspaceId={session.workspaceId}
            tree={tree}
            focusId={session.id}
            renderSurface={({ sessionId }: SurfaceParams) => {
              const found =
                sessionId === session.id
                  ? session
                  : { ...session, id: brandId<SessionId>({ value: sessionId }) };
              return <SessionWorkspace session={found} />;
            }}
          />
          {layout === 'drag' || layout === 'center' ? (
            <StageDragPreview isCenter={layout === 'center'} />
          ) : null}
        </div>
      );
    },
    [layout],
  );
  return <ActivityRunScene onSeeded={seed} isPageFollowed renderMain={renderMain} />;
};
