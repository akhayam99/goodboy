import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from 'react';
import { Button, cn, EmptyState } from '@goodboy/ui';
import type { DiffLayoutMode } from '../../hooks/useDiffLayoutMode/diffLayoutMode';
import type { DiffCommentAnchor, DiffCommentSide, FileDiff } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { useFileSides, type FileSidesLoader } from '../../hooks/useFileSides';
import { useDiffTokens } from '../../hooks/useDiffTokens';
import { useRevealInFile } from '../../hooks/useRevealInFile';
import { useVisibleLines } from '../../hooks/useVisibleLines';
import { bodyEstimatePx } from '../../lib/bodyEstimatePx';
import { isGeneratedPath } from '../../lib/fileStatus';
import { lineText } from '../../lib/lineText';
import { BodyNotice } from './BodyNotice';
import { NewCommentComposer } from './NewCommentComposer';
import { anchorEnd, spotKey, useFileThreads } from '../../hooks/useFileThreads';
import { CommentThread } from './CommentThread';
import { lineInViewOf } from '../../lib/lineInViewOf';
import type { ViewedState } from '../../lib/reviewedFiles';
import { DiffRows, type LineSelection, type LineSpot } from './DiffRows';
import { FileHeader } from './FileHeader';
import type { Composer, Drag, DiffBodyState, DiffBodyTarget } from './types';
import type { DiffComments, DiffFileActions, DiffReveal, DiffThread, DiffViewed } from './types';

type Props = {
  readonly file: FileDiff;
  readonly loadFileSides: FileSidesLoader | null;
  readonly registerExpandAll: ((path: string, expand: (() => Promise<void>) | null) => void) | null;
  readonly layout: DiffLayoutMode;
  readonly threads: ReadonlyArray<DiffThread>;
  readonly comments: DiffComments | null;
  readonly viewedState: ViewedState | null;
  readonly onToggleViewed: DiffViewed['onToggle'] | null;
  readonly fileActions: DiffFileActions | null;
  readonly registerRef: RefCallback<HTMLElement>;
  readonly isVisible: boolean;
  readonly bodyState: DiffBodyState;
  readonly onRetryBody: ((target: DiffBodyTarget) => void) | null;
  readonly isReadOnly: boolean;
  readonly isWhole: boolean;
  readonly reveal: DiffReveal | null;
  readonly onRevealPlaced: () => void;
  readonly onRevealed: () => void;
};

const rangeLabel = (anchor: DiffCommentAnchor): string =>
  anchor.endLineNumber && anchor.endLineNumber !== anchor.lineNumber
    ? `lines ${anchor.lineNumber} to ${anchor.endLineNumber}`
    : `line ${anchor.lineNumber}`;

const DiffFileView = ({
  file,
  loadFileSides,
  registerExpandAll,
  layout,
  threads,
  comments,
  viewedState: savedViewedState,
  onToggleViewed,
  fileActions,
  registerRef,
  isVisible,
  bodyState,
  onRetryBody,
  isReadOnly,
  isWhole,
  reveal,
  onRevealPlaced,
  onRevealed,
}: Props) => {
  const isBodyLoaded = bodyState === 'loaded';
  const context = useFileSides({ file, load: isBodyLoaded ? loadFileSides : null });
  const tokenHunks = useMemo(() => {
    if (context.gaps.length === 0) {
      return file.hunks;
    }
    return context.gaps.flatMap((gap) => {
      const contextHunk = {
        header: '',
        oldStart: gap.oldStart,
        newStart: gap.newStart,
        oldLines: 0,
        newLines: 0,
        lines: [...gap.before, ...gap.after],
      };
      const hunk = file.hunks[gap.index];
      if (hunk === undefined) {
        return [contextHunk];
      }
      return [contextHunk, hunk];
    });
  }, [context.gaps, file.hunks]);
  const viewedState = isReadOnly ? null : savedViewedState;
  const isHeavy = file.binary || isGeneratedPath(file.path);
  const isMarked = viewedState === 'viewed' || viewedState === 'checking';
  const [collapsed, setCollapsed] = useState(isMarked || isHeavy);
  const wasMarked = useRef(isMarked);
  useEffect(() => {
    if (isMarked !== wasMarked.current) {
      wasMarked.current = isMarked;
      setCollapsed(isMarked);
    }
  }, [isMarked]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [keyRange, setKeyRange] = useState<Drag | null>(null);
  const [composer, setComposer] = useState<Composer | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const setSection = useCallback(
    (node: HTMLElement | null) => {
      sectionRef.current = node;
      registerRef(node);
    },
    [registerRef],
  );
  const focusIn = (selector: string): void => {
    sectionRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  };
  const closeLine = (anchor: DiffCommentAnchor): void => {
    setComposer(null);
    focusIn(`[data-gutter="${anchor.side}:${anchor.lineNumber}"]`);
  };
  const closeFile = (): void => {
    setComposer(null);
    focusIn('[data-slot="diff-file-header"] button');
  };
  useRevealInFile({
    sectionRef,
    reveal,
    isBodyPending: bodyState === 'pending',
    onOpen: () => setCollapsed(false),
    onPlaced: onRevealPlaced,
    onDone: onRevealed,
  });
  const { visibleLines, totalLines, nextStep, showMore, showAll } = useVisibleLines({
    file,
    reveal,
  });
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;

  const tokens = useDiffTokens({
    path: file.path,
    hunks: tokenHunks,
    enabled: isVisible && !collapsed && !file.binary && isBodyLoaded,
  });

  const canComment = comments !== null && !isReadOnly;
  const { onLines, onFile, outdated, commentedSpots } = useFileThreads({
    threads,
    hunks: tokenHunks,
    isBodyLoaded,
  });

  const openOn = useCallback(({ side, start, end }: Drag): void => {
    const lo = Math.min(start, end);
    const hi = Math.max(start, end);
    setComposer({
      kind: 'line',
      anchor: { side, lineNumber: lo, ...(hi > lo ? { endLineNumber: hi } : {}) },
    });
  }, []);

  useEffect(() => {
    if (drag === null) {
      return;
    }
    const onUp = () => {
      const current = dragRef.current;
      if (current === null) {
        return;
      }
      openOn(current);
      setDrag(null);
    };
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [drag, openOn]);

  const marked = drag ?? keyRange;
  const selection: LineSelection | null = marked
    ? {
        side: marked.side,
        lo: Math.min(marked.start, marked.end),
        hi: Math.max(marked.start, marked.end),
      }
    : composer?.kind === 'line'
      ? {
          side: composer.anchor.side,
          lo: composer.anchor.lineNumber,
          hi: anchorEnd({ anchor: composer.anchor }),
        }
      : null;

  const onPress = (side: DiffCommentSide, line: number, extend: boolean) => {
    if (extend && composer?.kind === 'line' && composer.anchor.side === side) {
      const lo = Math.min(composer.anchor.lineNumber, line);
      const hi = Math.max(anchorEnd({ anchor: composer.anchor }), line);
      setComposer({
        kind: 'line',
        anchor: { side, lineNumber: lo, ...(hi > lo ? { endLineNumber: hi } : {}) },
      });
      return;
    }
    setDrag({ side, start: line, end: line });
  };

  const onHover = (side: DiffCommentSide, line: number) => {
    setDrag((current) =>
      current === null || current.side !== side ? current : { ...current, end: line },
    );
  };

  const renderThreads = (list: ReadonlyArray<DiffThread>) =>
    comments === null
      ? null
      : list.map((thread) => <CommentThread key={thread.id} thread={thread} comments={comments} />);

  const blocksAfter = (spot: LineSpot): ReactNode => {
    const list = onLines.get(spotKey(spot)) ?? [];
    const isComposerHere =
      composer?.kind === 'line' &&
      composer.anchor.side === spot.side &&
      anchorEnd({ anchor: composer.anchor }) === spot.line;
    if (list.length === 0 && !isComposerHere) {
      return null;
    }
    return (
      <div className="flex flex-col gap-2 font-sans">
        {renderThreads(list)}
        {isComposerHere && comments !== null && composer?.kind === 'line' ? (
          <NewCommentComposer
            label={`${comments.composerLabel} on ${rangeLabel(composer.anchor)}`}
            submitLabel={comments.submitLabel}
            onSave={({ body }) => comments.onSubmit(file.path, composer.anchor, body)}
            onClose={() => closeLine(composer.anchor)}
            onAsked={() => setComposer(null)}
            onAskAgent={
              comments.onAskAgent
                ? ({ body: note }) =>
                    comments.onAskAgent?.({
                      filePath: file.path,
                      anchor: composer.anchor,
                      text: lineText({
                        file: { ...file, hunks: tokenHunks },
                        anchor: composer.anchor,
                      }),
                      ...(note.length > 0 && { note }),
                    }) === true
                : undefined
            }
          />
        ) : null}
      </div>
    );
  };

  const hasContext = context.gaps.some((gap) => gap.before.length > 0 || gap.after.length > 0);
  const isSplit = layout === 'split';
  const bodyPx = useMemo(
    () => bodyEstimatePx({ file, isSplit, visibleLines }),
    [file, isSplit, visibleLines],
  );
  const { expandAll: expandContextAll } = context;
  const expandAll = useCallback(async (): Promise<void> => {
    const hasExpanded = await expandContextAll();
    if (!hasExpanded) {
      return;
    }
    showAll();
    setCollapsed(false);
  }, [expandContextAll, showAll]);
  const autoExpanded = useRef<{
    readonly path: string;
    readonly hunks: FileDiff['hunks'];
    readonly load: FileSidesLoader | null;
  } | null>(null);
  useEffect(() => {
    if (!isWhole) {
      return;
    }
    const last = autoExpanded.current;
    if (
      last !== null &&
      last.path === file.path &&
      last.hunks === file.hunks &&
      last.load === loadFileSides
    ) {
      return;
    }
    autoExpanded.current = { path: file.path, hunks: file.hunks, load: loadFileSides };
    void expandAll();
  }, [expandAll, file.hunks, file.path, isWhole, loadFileSides]);
  useEffect(() => {
    registerExpandAll?.(file.path, expandAll);
    return () => registerExpandAll?.(file.path, null);
  }, [expandAll, file.path, registerExpandAll]);

  const toggleViewed =
    onToggleViewed === null || isReadOnly
      ? null
      : () => onToggleViewed(file, viewedState !== 'viewed');
  const openInEditor = fileActions?.onOpenInEditor;
  const openHere =
    openInEditor === undefined
      ? null
      : () =>
          openInEditor({ path: file.path, line: lineInViewOf({ section: sectionRef.current }) });

  return (
    <section
      ref={setSection}
      data-file-path={file.path}
      aria-label={file.path}
      data-file-card=""
      className="flex min-w-0 flex-col"
    >
      <FileHeader
        file={file}
        isCollapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        viewed={viewedState}
        onToggleViewed={toggleViewed}
        onOpenInEditor={openHere}
        onShowWhole={
          file.binary || loadFileSides === null
            ? null
            : fileActions?.onShowWhole
              ? () => fileActions.onShowWhole?.(file)
              : () => void expandAll()
        }
        onCommentOnFile={
          comments?.allowFileLevel === true && !isReadOnly
            ? () => {
                setCollapsed(false);
                setComposer({ kind: 'file' });
              }
            : null
        }
      />
      {collapsed ? (
        isHeavy && !isMarked ? (
          <div className="flex items-center gap-2 px-3 py-2 text-meta text-muted-foreground">
            <span>{file.binary ? 'Binary file' : 'Generated file, hidden by default'}</span>
            {file.binary ? null : (
              <Button variant="ghost" size="sm" onClick={() => setCollapsed(false)}>
                Show file
              </Button>
            )}
          </div>
        ) : null
      ) : (
        <div
          data-slot="diff-file-body"
          className="flex min-w-0 flex-col gap-2 pb-2 [content-visibility:auto]"
          style={{ containIntrinsicSize: `auto ${bodyPx}px` }}
        >
          {outdated.length > 0 || onFile.length > 0 || composer?.kind === 'file' ? (
            <div className="flex flex-col gap-2 py-1">
              {renderThreads(outdated)}
              {renderThreads(onFile)}
              {composer?.kind === 'file' && comments !== null ? (
                <NewCommentComposer
                  label={comments.fileComposer?.label ?? `${comments.composerLabel} on this file`}
                  submitLabel={comments.fileComposer?.submitLabel ?? comments.submitLabel}
                  onSave={({ body }) => comments.onSubmit(file.path, null, body)}
                  onClose={closeFile}
                />
              ) : null}
            </div>
          ) : null}
          {bodyState !== 'loaded' ? (
            <BodyNotice state={bodyState} path={file.path} onRetry={onRetryBody} />
          ) : file.binary || (file.hunks.length === 0 && !hasContext) ? (
            <EmptyState
              size="section"
              icon={CONCEPT_ICONS.diff}
              tone={CONCEPT_TONE.diff}
              title={file.binary ? 'Binary file, no diff' : 'No changes'}
              className="justify-center"
            />
          ) : (
            <div className={cn('min-w-0', drag !== null && 'select-none')}>
              <DiffRows
                file={file}
                context={context}
                onOpenInEditor={openHere}
                layout={layout}
                tokens={tokens}
                visibleLines={visibleLines}
                canComment={canComment}
                selection={selection}
                isRangeCommented={(side, line) => commentedSpots.has(spotKey({ side, line }))}
                blocksAfter={blocksAfter}
                onPress={onPress}
                onHover={onHover}
                onRange={setKeyRange}
                onComment={openOn}
                onLeave={() => focusIn('[data-slot="diff-file-header"] button')}
              />
            </div>
          )}
          {nextStep > 0 ? (
            <div
              data-find-skip=""
              className="flex items-center justify-center gap-2 py-1 text-meta text-muted-foreground"
            >
              <span className="tabular-nums">
                {Math.min(visibleLines, totalLines)} of {totalLines} lines
              </span>
              <Button variant="ghost" size="sm" onClick={showMore}>
                Show {nextStep} more lines
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
};

export const DiffFile = memo(DiffFileView);
