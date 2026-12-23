import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn, PageColumn, useStudioRailFold } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectMountBaseBranch } from '../../../../store/slices/project-mounts/selectors';
import { DiffViewSelector } from '../DiffViewSelector';
import { useDiffKeys } from '../../hooks/useDiffKeys';
import { useDiffFileActions } from '../../hooks/useDiffFileActions';
import { useFilesReading } from '../../hooks/useFilesReading';
import { useReviewState } from '../../hooks/useReviewState';
import type { SessionDiff } from '../../hooks/useSessionDiff';
import { useTreeFocus } from '../../hooks/useTreeFocus';
import { nextUnviewedPath } from '../../lib/fileOrder';
import { viewedCountOf } from '../../lib/viewedCountOf';
import { TreeLoading } from '../ChangeTree/TreeLoading';
import { FileReader } from '../FileReader';
import { DiffView } from '../DiffView';
import { ToolbarRow } from '../DiffView/ToolbarRow';
import type { FilesFact } from '../../filesFact';
import { CHANGES_RAIL_SURFACE } from '../../changesRailSurface';
import { useIdentifierPeek } from '../../hooks/useIdentifierPeek';
import { BranchCommitsNotice } from './BranchCommitsNotice';
import { ChangesDetail } from './ChangesDetail';
import { ChangesFrame } from './ChangesFrame';
import { ChangesRailLayout } from './ChangesRailLayout';
import type { BranchRailSlot } from '../../../branch/branchRailSlotContext';
import { ChangesPlainBody } from './ChangesPlainBody';
import { ChangesRail } from './ChangesRail';
import { ChangesScopePill } from './ChangesScopePill';
import { ReviewProgress } from './ReviewProgress';
import { ResultsButton } from './ResultsButton';
import { diffResultsOf } from '../../lib/diffResults';
import type { DiffComments, DiffThread } from '../DiffView/types';

type Props = {
  readonly sessionId: SessionId;
  readonly workingDir: string | null;
  readonly worktreePath: string;
  readonly diff: SessionDiff;
  readonly isReadOnly?: boolean;
  readonly toolbarEnd?: ReactNode;
  readonly filesFact?: FilesFact;
  readonly commitTotal?: number | null;
  readonly notice?: ReactNode;
  readonly railSlot?: BranchRailSlot | null;
};

const FRAME_FOLD_BELOW_PX = 1060;

type DiffJump = {
  readonly path: string;
  readonly threadId: string | null;
};

type LayoutParams = {
  readonly shown: ReactNode;
};

export const ChangesPage = ({
  sessionId,
  workingDir,
  worktreePath,
  diff,
  isReadOnly = false,
  toolbarEnd,
  filesFact,
  commitTotal = null,
  notice = null,
  railSlot = null,
}: Props) => {
  const review = useReviewState({ sessionId, worktreePath, diff });
  const baseBranch = useAppStore((s) =>
    selectMountBaseBranch({ state: s, sessionId, path: worktreePath }),
  );
  const fold = useStudioRailFold({
    surface: CHANGES_RAIL_SURFACE,
    pane: railSlot?.pane ?? null,
    ...(railSlot !== null && { foldBelow: FRAME_FOLD_BELOW_PX }),
  });
  const { setFolded, canDock } = fold;
  const isFramed = railSlot !== null;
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
  const isWholeDiff = diff.view.kind === 'branch';
  const isDiffRead = !diff.loading && diff.error === null;
  const allPaths = useMemo(() => review.allFiles.map((file) => file.path), [review.allFiles]);
  const threads = review.comments.threads;
  const hasGoneThreads = useMemo(() => {
    if (!isDiffRead || !isWholeDiff) {
      return false;
    }
    const known = new Set(allPaths);
    return threads.some((thread) => !known.has(thread.filePath));
  }, [allPaths, isDiffRead, isWholeDiff, threads]);
  const results = useMemo(
    () => diffResultsOf({ threads, paths: allPaths, isWholeDiff }),
    [allPaths, isWholeDiff, threads],
  );
  const [jump, setJump] = useState<DiffJump | null>(null);
  const jumpRef = useRef(jump);
  jumpRef.current = jump;
  const resultCursor = useRef(-1);
  const shownPaths = review.tree.files;
  const { clearFilters } = review;
  const goToThread = useCallback(
    (thread: DiffThread) => {
      const isInDiff = allPaths.includes(thread.filePath);
      if (isInDiff && !shownPaths.some((file) => file.path === thread.filePath)) {
        clearFilters();
      }
      setJump({ path: thread.filePath, threadId: thread.id });
    },
    [allPaths, clearFilters, shownPaths],
  );
  const nextResult = useCallback(() => {
    if (results.threads.length === 0) {
      return;
    }
    resultCursor.current = (resultCursor.current + 1) % results.threads.length;
    const target = results.threads[resultCursor.current];
    if (target !== undefined) {
      goToThread(target);
    }
  }, [goToThread, results.threads]);
  const { clearFocus } = diff;
  const clearJump = useCallback(() => {
    if (jumpRef.current !== null) {
      setJump(null);
      return;
    }
    clearFocus();
  }, [clearFocus]);
  const comments = useMemo<DiffComments>(
    () => ({
      ...review.comments,
      onGoToComment: ({ threadId }) => {
        const target = threads.find((thread) => thread.fixTarget?.threadId === threadId);
        if (target !== undefined) {
          goToThread(target);
        }
      },
      onShowInDiff: ({ path }) => setJump({ path, threadId: null }),
    }),
    [goToThread, review.comments, threads],
  );
  const reading = useFilesReading({ sessionId, worktreePath, review, dismissTree: panel.dismiss });
  const { isAll, openFile, pickFile } = reading;

  useDiffKeys({
    enabled: hasTree,
    review,
    onFocusTree: panel.focus,
    onFocusFilter: panel.focusFilter,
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

  const filesHead = filesFact ?? {
    text: String(review.allFiles.length),
    count: review.allFiles.length,
    diff: null,
  };
  const filesTotal = filesHead.count ?? review.allFiles.length;
  const viewedCount = useMemo(
    () => viewedCountOf({ files: review.allFiles, stateOf: review.viewed.stateOf }),
    [review.allFiles, review.viewed.stateOf],
  );

  const nextUnviewed = useCallback(() => {
    const target = nextUnviewedPath({
      files: review.tree.files,
      from: review.activePath,
      stateOf: review.viewed.stateOf,
      wrap: true,
    });
    if (target !== null) {
      pickFile(target);
    }
  }, [pickFile, review.activePath, review.tree.files, review.viewed.stateOf]);

  const selector = (
    <>
      <ChangesScopePill sessionId={sessionId} worktreePath={worktreePath} />
      <DiffViewSelector
        view={diff.view}
        onChange={diff.setView}
        commits={diff.commits}
        status={diff.status}
        baseBranch={baseBranch}
        loading={diff.loading}
        commitTotal={commitTotal}
      />
    </>
  );
  const end = (
    <>
      {results.label === '' ? null : <ResultsButton label={results.label} onNext={nextResult} />}
      {hasTree ? (
        <ReviewProgress viewedCount={viewedCount} total={filesTotal} onNext={nextUnviewed} />
      ) : null}
      {toolbarEnd}
    </>
  );
  const belowToolbar = (
    <>
      {notice === null ? null : (
        <div className={cn('shrink-0 pb-2 empty:hidden', !isFramed && 'pl-4 pr-6')}>{notice}</div>
      )}
      {diff.metaError === null ? null : <BranchCommitsNotice error={diff.metaError} />}
    </>
  );
  const ownToolbar = isFramed ? (
    <PageColumn width="column" className="flex shrink-0 flex-col gap-default pb-default">
      <ToolbarRow start={selector} end={end} isRow={false} />
      {belowToolbar}
    </PageColumn>
  ) : (
    <>
      <ToolbarRow start={selector} end={end} isRow />
      {belowToolbar}
    </>
  );
  const plainBody = (
    <ChangesPlainBody
      diff={diff}
      baseBranch={baseBranch}
      isAll={isAll}
      onShowAllFiles={() => reading.selectMode('all')}
      onClearFilters={review.clearFilters}
    />
  );

  const isDiffShown = (hasTree && !isFilteredOut) || hasGoneThreads;
  const detail = (
    <ChangesDetail
      isFramed={isFramed}
      isDiffShown={isDiffShown}
      toolbar={ownToolbar}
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
          files={review.tree.files}
          bodies={diff.bodies}
          loadFileSides={loadFileSides}
          comments={comments}
          allPaths={isDiffRead && isWholeDiff ? allPaths : null}
          viewed={review.viewed}
          fileActions={fileActions}
          focusPath={jump === null ? diff.focusPath : jump.path}
          focusThreadId={jump === null ? diff.focusThreadId : jump.threadId}
          onFocusHandled={clearJump}
          registerScroller={review.registerScroller}
          registerFileFocus={review.registerFileFocus}
          onActivePathChange={review.setActivePath}
          isReadOnly={isReadOnly}
          presentation={isFramed ? 'pane' : 'split'}
          identifierPeek={identifierPeek}
          toolbarStart={selector}
          toolbarEnd={end}
          belowToolbar={belowToolbar}
        />
      }
    />
  );

  const railContent = diff.loading ? (
    <TreeLoading />
  ) : hasTree || (isAll && diff.error === null) ? (
    <ChangesRail
      review={review}
      reading={reading}
      worktreePath={worktreePath}
      total={filesTotal}
      isReadOnly={isReadOnly}
      fileActions={fileActions}
      onLeave={() => {
        if (review.activePath !== null) {
          review.focusFile(review.activePath);
        }
        panel.dismiss();
      }}
    />
  ) : null;

  const layoutOf = ({ shown }: LayoutParams) => (
    <ChangesRailLayout
      isFramed={isFramed}
      isCollapsed={fold.isCollapsed}
      onCollapsedChange={setFolded}
      hasHeader={railContent !== null && !diff.loading}
      mode={isAll ? 'all' : 'changed'}
      onMode={reading.selectMode}
      count={filesTotal}
      fact={filesHead}
      rail={railContent}
      onRailBody={setRailBody}
      detail={shown}
    />
  );

  return <ChangesFrame railSlot={railSlot} detail={detail} layoutOf={layoutOf} />;
};
