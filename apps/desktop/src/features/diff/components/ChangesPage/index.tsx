import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { PageColumn, useStudioRailFold } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectMountBaseBranch } from '../../../../store/slices/project-mounts/selectors';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
import { TabEnd } from '../../../../shared/components/TabEnd';
import type { BranchRailSlot } from '../../../branch/branchRailSlotContext';
import { CHANGES_RAIL_SURFACE } from '../../changesRailSurface';
import type { FilesFact } from '../../filesFact';
import { useAnnounceWaiting } from '../../hooks/useAnnounceWaiting';
import { useChangesBranches } from '../../hooks/useChangesBranches';
import { useDiffFileActions } from '../../hooks/useDiffFileActions';
import { useDiffKeys } from '../../hooks/useDiffKeys';
import { useFileFind } from '../../hooks/useFileFind';
import { useFilesReading } from '../../hooks/useFilesReading';
import { useIdentifierPeek } from '../../hooks/useIdentifierPeek';
import { useNextStop } from '../../hooks/useNextStop';
import { useResultJump } from '../../hooks/useResultJump';
import { useReviewState } from '../../hooks/useReviewState';
import type { SessionDiff } from '../../hooks/useSessionDiff';
import { useTreeFocus } from '../../hooks/useTreeFocus';
import { TreeLoading } from '../ChangeTree/TreeLoading';
import { DiffView } from '../DiffView';
import { DiffViewSelector } from '../DiffViewSelector';
import { FileReader } from '../FileReader';
import { BranchCommitsNotice } from './BranchCommitsNotice';
import { ChangesDetail } from './ChangesDetail';
import { ChangesFrame } from './ChangesFrame';
import { ChangesPlainBody } from './ChangesPlainBody';
import { ChangesRail } from './ChangesRail';
import { ChangesRailLayout } from './ChangesRailLayout';
import { NextStopButton } from './NextStopButton';
import { PatchFailureNotice } from './PatchFailureNotice';
import { RailHead } from './RailHead';
import { ScopeNote } from './ScopeNote';

type Props = {
  readonly sessionId: SessionId;
  readonly workingDir: string | null;
  readonly worktreePath: string;
  readonly diff: SessionDiff;
  readonly isReadOnly?: boolean;
  readonly filesFact?: FilesFact;
  readonly notice?: ReactNode;
  readonly railSlot?: BranchRailSlot | null;
};

type LayoutParams = {
  readonly shown: ReactNode;
};

const FRAME_FOLD_BELOW_PX = 1060;

export const ChangesPage = ({
  sessionId,
  workingDir,
  worktreePath,
  diff,
  isReadOnly = false,
  filesFact,
  notice = null,
  railSlot = null,
}: Props) => {
  const review = useReviewState({ sessionId, worktreePath, diff });
  const jump = useResultJump({ review, diff });
  const baseBranch = useAppStore((s) =>
    selectMountBaseBranch({ state: s, sessionId, path: worktreePath }),
  );
  useAnnounceWaiting({ threads: review.comments.threads });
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

  const hasTree = !diff.loading && diff.error === null && diff.files.length > 0;
  const isFilteredOut = hasTree && review.tree.files.length === 0;
  const reading = useFilesReading({ sessionId, worktreePath, review, dismissTree: panel.dismiss });
  const { isAll, openFile, pickFile } = reading;
  const stop = useNextStop({
    review,
    waiting: jump.waiting,
    isReadOnly,
    pickFile,
    onThread: jump.goToThread,
  });

  const find = useFileFind({ fileCount: review.allFiles.length, query: review.query });
  const focusFind = (): void => {
    if (find.isShown) {
      panel.focusFilter();
      return;
    }
    find.open();
    openRail();
  };

  useDiffKeys({
    enabled: hasTree,
    isReading: openFile !== null,
    isReadOnly,
    review: openFile === null ? review : { ...review, jumpTo: pickFile, stepTo: pickFile },
    onNext: stop.next,
    onFocusTree: panel.focus,
    onFocusFilter: focusFind,
  });

  const identifierPeek = useIdentifierPeek({
    sessionId,
    worktreePath,
    isCommitView: diff.view.kind === 'commit',
  });
  const { fileActions, loadFileSides } = useDiffFileActions({
    sessionId,
    workingDir,
    worktreePath,
    view: diff.view,
    baseBranch,
  });

  const fact = filesFact ?? { text: null, count: null, diff: null };
  const total = fact.count ?? review.allFiles.length;
  const copyText = useCopyText();
  const copyPatch = useMemo(
    () => (diff.patch === '' ? null : () => void copyText({ text: diff.patch })),
    [copyText, diff.patch],
  );
  const branches = useChangesBranches({ sessionId, worktreePath });
  const scope = (
    <DiffViewSelector
      view={diff.view}
      onChange={diff.setView}
      commits={diff.commits}
      status={diff.status}
      baseBranch={baseBranch}
      fileCount={diff.view.kind === 'branch' && !diff.loading ? total : null}
      branches={branches}
      onCopyPatch={copyPatch}
    />
  );
  const next = hasTree ? <NextStopButton stop={stop} isReadOnly={isReadOnly} /> : null;
  const hasRail = hasTree || (isAll && !diff.loading && diff.error === null);
  const isRailless = !hasRail && !diff.loading;
  const head = (
    <>
      {isRailless ? <div className="flex min-w-0">{scope}</div> : null}
      {diff.metaError === null ? null : <BranchCommitsNotice error={diff.metaError} />}
      <PatchFailureNotice diff={diff} />
      {notice}
      {isRailless ? null : (
        <ScopeNote view={diff.view} commits={diff.commits} onChange={diff.setView} />
      )}
    </>
  );
  const plainHead = (
    <>
      <TabEnd>{next}</TabEnd>
      <PageColumn
        width="column"
        className="flex shrink-0 flex-col gap-tight pb-default empty:hidden"
      >
        {head}
      </PageColumn>
    </>
  );
  const plainBody = (
    <ChangesPlainBody
      diff={diff}
      baseBranch={baseBranch}
      isAll={isAll}
      isEveryFileViewed={review.isLeftOnly && review.query === ''}
      onShowAllFiles={() => reading.selectMode('all')}
      onClearFilters={review.clearFilters}
    />
  );
  const detail = (
    <ChangesDetail
      isFramed={isFramed}
      isDiffShown={(hasTree && !isFilteredOut) || jump.hasGoneThreads}
      head={plainHead}
      plainBody={plainBody}
      fileReader={
        openFile === null ? null : (
          <FileReader
            key={`${worktreePath}:${openFile.relPath}`}
            sessionId={sessionId}
            sessionDir={worktreePath}
            entry={openFile}
            baseBranch={baseBranch ?? 'its base branch'}
            onBack={reading.backToChanges}
          />
        )
      }
      diffView={
        <DiffView
          files={review.steps}
          groups={review.groups}
          bodies={diff.bodies}
          loadFileSides={loadFileSides}
          comments={jump.comments}
          viewed={review.viewed}
          fileActions={fileActions}
          focusPath={jump.focusPath}
          focusThreadId={jump.focusThreadId}
          focusLine={jump.focusLine}
          onFocusHandled={jump.clearFocus}
          registerScroller={review.registerScroller}
          registerFileFocus={review.registerFileFocus}
          onActivePathChange={review.setActivePath}
          isReadOnly={isReadOnly}
          identifierPeek={identifierPeek}
          head={head}
          controls={next}
        />
      }
    />
  );

  const leaveTree = (): void => {
    if (review.activePath !== null) {
      review.focusFile(review.activePath);
    }
    panel.dismiss();
  };
  const railContent = diff.loading ? (
    <TreeLoading />
  ) : hasRail ? (
    <ChangesRail
      review={review}
      reading={reading}
      worktreePath={worktreePath}
      total={total}
      left={stop.left}
      find={find}
      isReadOnly={isReadOnly}
      fileActions={fileActions}
      onLeave={leaveTree}
    />
  ) : null;
  const layoutOf = ({ shown }: LayoutParams) => (
    <ChangesRailLayout
      isFramed={isFramed}
      isCollapsed={isCollapsed}
      onCollapsedChange={setFolded}
      header={hasRail ? <RailHead scope={scope} fact={fact} /> : null}
      rail={railContent}
      onRailBody={setRailBody}
      detail={shown}
    />
  );

  return <ChangesFrame railSlot={railSlot} detail={detail} layoutOf={layoutOf} />;
};
