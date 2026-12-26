import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { FileDiff, MountId, SessionId } from '@goodboy/types';
import { useStudioRailFold } from '@goodboy/ui';
import type { BranchRailSlot } from '../branch/branchRailSlotContext';
import { CHANGES_RAIL_SURFACE } from './changesRailSurface';
import { useDiffKeys } from './hooks/useDiffKeys';
import { useFileFind } from './hooks/useFileFind';
import { useFileReview } from './hooks/useFileReview';
import { useNextStop } from './hooks/useNextStop';
import { useTreeFocus } from './hooks/useTreeFocus';
import { useViewedMarks } from './hooks/useViewedMarks';
import { ChangesFrame } from './components/ChangesPage/ChangesFrame';
import { ChangesRail } from './components/ChangesPage/ChangesRail';
import { ChangesRailLayout } from './components/ChangesPage/ChangesRailLayout';
import { NextStopButton } from './components/ChangesPage/NextStopButton';
import { RailHead } from './components/ChangesPage/RailHead';
import { DiffView } from './components/DiffView';
import type { DiffComments, DiffThread } from './components/DiffView/types';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly files: ReadonlyArray<FileDiff>;
  readonly patch: string;
  readonly marksScope: string;
  readonly title: string;
  readonly comments: DiffComments;
  readonly controls: ReactNode;
  readonly railSlot: BranchRailSlot | null;
};

type LayoutParams = {
  readonly shown: ReactNode;
};

const FRAME_FOLD_BELOW_PX = 1060;
const WHOLE_BRANCH = { kind: 'branch' } as const;
const NOTHING_WAITS: ReadonlyArray<DiffThread> = [];
const ignore = (): void => undefined;

export const FilesDiff = ({
  sessionId,
  mountId,
  files,
  patch,
  marksScope,
  title,
  comments,
  controls,
  railSlot,
}: Props) => {
  const marks = useViewedMarks({
    sessionId,
    view: WHOLE_BRANCH,
    mountId,
    patch,
    worktreePath: null,
    scope: marksScope,
  });
  const review = useFileReview({
    sessionId,
    mountId,
    files,
    threads: comments.threads,
    viewed: marks,
    focusPath: null,
  });
  const isFramed = railSlot !== null;
  const { isCollapsed, setFolded, canDock } = useStudioRailFold({
    surface: CHANGES_RAIL_SURFACE,
    pane: railSlot?.pane ?? null,
    ...(isFramed && { foldBelow: FRAME_FOLD_BELOW_PX }),
  });
  const [railBody, setRailBody] = useState<HTMLDivElement | null>(null);
  const openRail = useCallback(() => setFolded(false), [setFolded]);
  const dismissRail = useCallback(() => {
    if (!canDock) {
      setFolded(true);
    }
  }, [canDock, setFolded]);
  const panel = useTreeFocus({ host: railBody, open: openRail, dismiss: dismissRail });
  const find = useFileFind({ fileCount: files.length, query: review.query });
  const stop = useNextStop({
    review,
    waiting: NOTHING_WAITS,
    isReadOnly: false,
    pickFile: review.jumpTo,
    onThread: ignore,
  });
  useDiffKeys({
    enabled: true,
    isReading: false,
    isReadOnly: false,
    review,
    onNext: stop.next,
    onFocusTree: panel.focus,
    onFocusFilter: () => {
      find.open();
      openRail();
      panel.focusFilter();
    },
  });
  const fact = useMemo(
    () => ({
      text: null,
      count: files.length,
      diff: {
        additions: files.reduce((sum, file) => sum + file.additions, 0),
        deletions: files.reduce((sum, file) => sum + file.deletions, 0),
      },
    }),
    [files],
  );
  const leaveTree = (): void => {
    if (review.activePath !== null) {
      review.focusFile(review.activePath);
    }
    panel.dismiss();
  };
  const layoutOf = ({ shown }: LayoutParams) => (
    <ChangesRailLayout
      isFramed={isFramed}
      isCollapsed={isCollapsed}
      onCollapsedChange={setFolded}
      header={
        <RailHead
          scope={<span className="min-w-0 truncate px-2 text-ui text-foreground">{title}</span>}
          fact={fact}
        />
      }
      rail={
        <ChangesRail
          review={review}
          reading={null}
          worktreePath={null}
          total={files.length}
          left={stop.left}
          find={find}
          isReadOnly={false}
          fileActions={null}
          onLeave={leaveTree}
        />
      }
      onRailBody={setRailBody}
      detail={shown}
    />
  );
  const detail = (
    <DiffView
      files={review.steps}
      groups={review.groups}
      comments={comments}
      viewed={review.viewed}
      registerScroller={review.registerScroller}
      registerFileFocus={review.registerFileFocus}
      onActivePathChange={review.setActivePath}
      controls={
        <>
          <NextStopButton stop={stop} isReadOnly={false} />
          {controls}
        </>
      }
    />
  );
  return <ChangesFrame railSlot={railSlot} detail={detail} layoutOf={layoutOf} />;
};
