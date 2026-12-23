import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from 'react';
import { ScrollFade, Skeleton, appScrollIntoView } from '@goodboy/ui';
import { useSnapToTop } from '../../hooks/useSnapToTop';
import type { DiffLayoutMode } from '../../hooks/useDiffLayoutMode/diffLayoutMode';
import type { FileDiff } from '@goodboy/types';
import { useDiffLayoutMode } from '../../hooks/useDiffLayoutMode';
import { useActivePathNotice } from '../../hooks/useActivePathNotice';
import { effectiveDiffLayout } from '../../hooks/useDiffLayoutMode/effectiveDiffLayout';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { useScrollAnchor } from '../../../../shared/hooks/useScrollAnchor';

import { useDiffWrap } from '../../hooks/useDiffWrap';
import { useRequestSeenBodies } from '../../hooks/useRequestSeenBodies';
import type { FileSidesLoader } from '../../hooks/useFileSides';
import { PeekHost, type IdentifierPeekConfig } from '../IdentifierPeek/PeekHost';
import { DiffFile } from './DiffFile';
import { DisplayMenu } from './DisplayMenu';
import { GoneFileThreads } from './GoneFileThreads';
import { ThreadVisitHold } from './threadVisitHold';
import { PaneFrame } from './PaneFrame';
import { ToolbarRow } from './ToolbarRow';
import type { DiffBodies, DiffComments, DiffFileActions, DiffThread, DiffViewed } from './types';

export type { DiffComments, DiffThread } from './types';

const BATCH_SIZE = 20;
const SETTLE_FRAMES = 30;
const STABLE_FRAMES = 3;
const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;
const FILE_CARD_SELECTOR = '[data-file-card]';

type Props = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly bodies?: DiffBodies | null;
  readonly loadFileSides?: FileSidesLoader | null;
  readonly registerExpandAll?:
    ((path: string, expand: (() => Promise<void>) | null) => void) | null;
  readonly comments?: DiffComments | null;
  readonly allPaths?: ReadonlyArray<string> | null;
  readonly viewed?: DiffViewed | null;
  readonly fileActions?: DiffFileActions | null;
  readonly focusPath?: string | null;
  readonly focusThreadId?: string | null;
  readonly onFocusHandled?: () => void;
  readonly registerScroller?: (scroll: ((path: string) => void) | null) => void;
  readonly registerFileFocus?: (focus: ((path: string) => void) | null) => void;
  readonly onActivePathChange?: (path: string) => void;
  readonly presentation?: 'pane' | 'peek' | 'inline' | 'split';
  readonly footer?: ReactNode;
  readonly isReadOnly?: boolean;
  readonly isWholeFile?: boolean;
  readonly layoutOverride?: DiffLayoutMode | null;
  readonly toolbarStart?: ReactNode;
  readonly toolbarEnd?: ReactNode;
  readonly belowToolbar?: ReactNode;
  readonly columnWidth?: 'column' | 'full';
  readonly identifierPeek?: IdentifierPeekConfig | null;
};

const EMPTY_THREADS: ReadonlyArray<DiffThread> = [];

const matchPath = (files: ReadonlyArray<FileDiff>, path: string): string | null =>
  files.find((file) => file.path === path || path.endsWith(`/${file.path}`))?.path ?? null;

const offsetFromTop = (element: HTMLElement, viewport: HTMLElement | null): number =>
  element.getBoundingClientRect().top - (viewport?.getBoundingClientRect().top ?? 0);

export const DiffView = ({
  files,
  bodies = null,
  loadFileSides = null,
  registerExpandAll = null,
  comments = null,
  allPaths = null,
  viewed = null,
  fileActions = null,
  focusPath = null,
  focusThreadId = null,
  onFocusHandled,
  registerScroller,
  registerFileFocus,
  onActivePathChange,
  presentation = 'pane',
  footer,
  isReadOnly = false,
  isWholeFile = false,
  layoutOverride = null,
  toolbarStart,
  toolbarEnd,
  belowToolbar = null,
  columnWidth = 'column',
  identifierPeek = null,
}: Props) => {
  const isPeek = presentation === 'peek';
  const [savedLayout, setLayout] = useDiffLayoutMode();
  const [savedWrap, setWrap] = useDiffWrap();
  const inner = useElementWidth();
  const fit = effectiveDiffLayout({ preference: savedLayout, innerWidthPx: inner.width });
  const layout: DiffLayoutMode = isPeek ? (layoutOverride ?? 'unified') : fit.layout;
  const wrap = isPeek || savedWrap;
  const [mountedCount, setMountedCount] = useState(BATCH_SIZE);
  const setActivePath = useActivePathNotice({ onActivePathChange });
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const [pendingThreadId, setPendingThreadId] = useState<string | null>(null);
  const clearPendingThread = useCallback(() => setPendingThreadId(null), []);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const fileRefs = useRef(new Map<string, HTMLElement>());
  const refCallbacks = useRef(new Map<string, RefCallback<HTMLElement>>());
  const observerRef = useRef<IntersectionObserver | null>(null);
  const pendingScroll = useRef<string | null>(null);
  const intersecting = useRef(new Set<string>());
  const lockedPath = useRef<string | null>(null);
  const settleFrame = useRef<number | null>(null);
  const focusFrame = useRef<number | null>(null);
  const registerExpandAllRef = useRef(registerExpandAll);
  registerExpandAllRef.current = registerExpandAll;
  const trackExpandAll = useCallback((path: string, expand: (() => Promise<void>) | null) => {
    registerExpandAllRef.current?.(path, expand);
  }, []);
  const filesRef = useRef(files);
  filesRef.current = files;
  const pathsKey = useMemo(() => files.map((file) => file.path).join('\n'), [files]);

  const shownComments = useMemo<DiffComments | null>(() => {
    if (comments === null || !isReadOnly) {
      return comments;
    }
    return {
      threads: comments.threads,
      submitLabel: comments.submitLabel,
      composerLabel: comments.composerLabel,
      allowFileLevel: false,
      onSubmit: comments.onSubmit,
      ...(comments.onOpenInComments !== undefined && {
        onOpenInComments: comments.onOpenInComments,
      }),
      ...(comments.onGoToComment !== undefined && { onGoToComment: comments.onGoToComment }),
      ...(comments.onShowInDiff !== undefined && { onShowInDiff: comments.onShowInDiff }),
    };
  }, [comments, isReadOnly]);

  const threadsByFile = useMemo(() => {
    const map = new Map<string, DiffThread[]>();
    for (const thread of shownComments?.threads ?? []) {
      const list = map.get(thread.filePath) ?? [];
      list.push(thread);
      map.set(thread.filePath, list);
    }
    return map;
  }, [shownComments?.threads]);

  const goneThreads = useMemo(() => {
    if (allPaths === null) {
      return EMPTY_THREADS;
    }
    const known = new Set(allPaths);
    return (shownComments?.threads ?? [])
      .filter((thread) => !known.has(thread.filePath))
      .map((thread): DiffThread => ({ ...thread, isOutdated: true }));
  }, [allPaths, shownComments?.threads]);
  const goneCount = goneThreads.length;
  const visitHold = useRef(new Set<string>());
  const goneRef = useRef<HTMLDivElement | null>(null);

  const threadFocusOf = useMemo(() => {
    const map = new Map<string, string>();
    const thread =
      pendingThreadId === null
        ? undefined
        : (shownComments?.threads ?? []).find((candidate) => candidate.id === pendingThreadId);
    if (thread !== undefined) {
      map.set(thread.filePath, thread.id);
    }
    return map;
  }, [pendingThreadId, shownComments?.threads]);

  const snapToTop = useSnapToTop();
  const cancelSettle = useCallback(() => {
    if (settleFrame.current !== null) {
      cancelAnimationFrame(settleFrame.current);
      settleFrame.current = null;
    }
  }, []);

  const topFilePath = useCallback((): string | null => {
    const rootTop = viewportRef.current?.getBoundingClientRect().top ?? 0;
    for (const file of filesRef.current) {
      if (!intersecting.current.has(file.path)) {
        continue;
      }
      const element = fileRefs.current.get(file.path);
      if (element && element.getBoundingClientRect().bottom > rootTop + 1) {
        return file.path;
      }
    }
    return null;
  }, []);

  const syncActivePath = useCallback(() => {
    if (lockedPath.current !== null) {
      return;
    }
    const top = topFilePath();
    if (top !== null) {
      setActivePath(top);
    }
  }, [setActivePath, topFilePath]);

  useLayoutEffect(() => {
    lockedPath.current = null;
    intersecting.current = new Set();
    const pending = pendingScroll.current;
    const index =
      pending === null ? -1 : filesRef.current.findIndex((file) => file.path === pending);
    if (index < 0) {
      pendingScroll.current = null;
      setMountedCount(BATCH_SIZE);
      return;
    }
    setMountedCount(
      Math.min(Math.ceil((index + 1) / BATCH_SIZE) * BATCH_SIZE, filesRef.current.length),
    );
  }, [pathsKey]);

  useEffect(() => cancelSettle, [cancelSettle]);

  const holdForJump = useCallback(() => lockedPath.current !== null, []);
  useScrollAnchor({ viewportRef, rowSelector: FILE_CARD_SELECTOR, shouldHold: holdForJump });

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }
    let frame: number | null = null;
    const release = () => {
      lockedPath.current = null;
      cancelSettle();
    };
    const onScroll = () => {
      if (lockedPath.current !== null || frame !== null) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = null;
        syncActivePath();
      });
    };
    for (const name of USER_SCROLL_EVENTS) {
      viewport.addEventListener(name, release, { passive: true });
    }
    viewport.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      for (const name of USER_SCROLL_EVENTS) {
        viewport.removeEventListener(name, release);
      }
      viewport.removeEventListener('scroll', onScroll);
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [cancelSettle, syncActivePath]);

  useEffect(() => {
    if (mountedCount >= files.length) {
      return;
    }
    const schedule = typeof requestIdleCallback === 'function' ? requestIdleCallback : setTimeout;
    const cancel = typeof cancelIdleCallback === 'function' ? cancelIdleCallback : clearTimeout;
    const id = schedule(() =>
      setMountedCount((count) => Math.min(count + BATCH_SIZE, files.length)),
    );
    return () => cancel(id as number);
  }, [files.length, mountedCount]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(new Set(filesRef.current.map((file) => file.path)));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const nowSeen: string[] = [];
        for (const entry of entries) {
          const path = entry.target.getAttribute('data-file-path');
          if (path === null) {
            continue;
          }
          if (!entry.isIntersecting) {
            intersecting.current.delete(path);
            continue;
          }
          intersecting.current.add(path);
          nowSeen.push(path);
        }
        if (nowSeen.length > 0) {
          setSeen((current) => {
            if (nowSeen.every((path) => current.has(path))) {
              return current;
            }
            return new Set([...current, ...nowSeen]);
          });
        }
        syncActivePath();
      },
      { root: viewportRef.current, rootMargin: '400px 0px 0px 0px', threshold: 0 },
    );
    observerRef.current = observer;
    for (const element of fileRefs.current.values()) {
      observer.observe(element);
    }
    return () => {
      observer.disconnect();
      if (observerRef.current === observer) {
        observerRef.current = null;
      }
    };
  }, [pathsKey, syncActivePath]);

  useRequestSeenBodies({ bodies, seen });

  const registerRef = useCallback((path: string): RefCallback<HTMLElement> => {
    const existing = refCallbacks.current.get(path);
    if (existing) {
      return existing;
    }
    const callback: RefCallback<HTMLElement> = (element) => {
      const previous = fileRefs.current.get(path);
      if (previous && previous !== element) {
        observerRef.current?.unobserve(previous);
      }
      if (element === null) {
        fileRefs.current.delete(path);
        return;
      }
      fileRefs.current.set(path, element);
      observerRef.current?.observe(element);
    };
    refCallbacks.current.set(path, callback);
    return callback;
  }, []);

  const anchorTo = useCallback(
    (path: string, element: HTMLElement) => {
      cancelSettle();
      lockedPath.current = path;
      setActivePath(path);
      snapToTop({ element });
      let last = offsetFromTop(element, viewportRef.current);
      let frames = 0;
      let stable = 0;
      const tick = () => {
        const current = fileRefs.current.get(path);
        if (!current || lockedPath.current !== path) {
          settleFrame.current = null;
          return;
        }
        const offset = offsetFromTop(current, viewportRef.current);
        const settled =
          viewportRef.current === null ? Math.abs(offset - last) <= 1 : Math.abs(offset) <= 1;
        stable = settled ? stable + 1 : 0;
        if (!settled) {
          snapToTop({ element: current });
        }
        last = offsetFromTop(current, viewportRef.current);
        frames += 1;
        if (stable >= STABLE_FRAMES || frames >= SETTLE_FRAMES) {
          settleFrame.current = null;
          return;
        }
        settleFrame.current = requestAnimationFrame(tick);
      };
      settleFrame.current = requestAnimationFrame(tick);
    },
    [cancelSettle, setActivePath, snapToTop],
  );

  const scrollToFile = useCallback(
    (path: string) => {
      const element = fileRefs.current.get(path);
      if (element) {
        anchorTo(path, element);
        return;
      }
      const index = filesRef.current.findIndex((file) => file.path === path);
      if (index < 0) {
        return;
      }
      pendingScroll.current = path;
      const needed = Math.min(
        Math.ceil((index + 1) / BATCH_SIZE) * BATCH_SIZE,
        filesRef.current.length,
      );
      setMountedCount((count) => Math.max(count, needed));
    },
    [anchorTo],
  );

  useEffect(() => {
    registerScroller?.(scrollToFile);
    return () => registerScroller?.(null);
  }, [registerScroller, scrollToFile]);

  const focusFile = useCallback((path: string) => {
    fileRefs.current
      .get(path)
      ?.querySelector<HTMLElement>('[data-slot="diff-file-header"] button')
      ?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    registerFileFocus?.(focusFile);
    return () => registerFileFocus?.(null);
  }, [focusFile, registerFileFocus]);

  useEffect(() => {
    const path = pendingScroll.current;
    if (path === null) {
      return;
    }
    const element = fileRefs.current.get(path);
    if (!element) {
      return;
    }
    pendingScroll.current = null;
    anchorTo(path, element);
  }, [anchorTo, mountedCount, pathsKey]);

  useEffect(
    () => () => {
      if (focusFrame.current !== null) {
        cancelAnimationFrame(focusFrame.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (focusPath === null || (pathsKey === '' && goneCount === 0)) {
      return;
    }
    const target = matchPath(filesRef.current, focusPath);
    setPendingThreadId(target === null ? null : focusThreadId);
    onFocusHandled?.();
    if (target === null) {
      const gone =
        focusThreadId === null
          ? null
          : (goneRef.current?.querySelector<HTMLElement>(
              `[data-thread-id="${CSS.escape(focusThreadId)}"]`,
            ) ?? null);
      if (gone !== null) {
        appScrollIntoView({ element: gone, block: 'center' });
        gone.focus({ preventScroll: true });
      }
      return;
    }
    if (focusFrame.current !== null) {
      cancelAnimationFrame(focusFrame.current);
    }
    focusFrame.current = requestAnimationFrame(() => {
      focusFrame.current = null;
      scrollToFile(target);
    });
  }, [focusPath, focusThreadId, goneCount, onFocusHandled, pathsKey, scrollToFile]);

  const body = (
    <div ref={inner.ref} data-reading-region="" className="flex flex-col gap-2 pb-6">
      {goneThreads.length > 0 && shownComments !== null ? (
        <div ref={goneRef} className="min-w-0">
          <GoneFileThreads threads={goneThreads} comments={shownComments} />
        </div>
      ) : null}
      {files.slice(0, mountedCount).map((file) => (
        <DiffFile
          key={file.path}
          file={file}
          loadFileSides={loadFileSides}
          registerExpandAll={trackExpandAll}
          layout={layout}
          wrap={wrap}
          threads={threadsByFile.get(file.path) ?? EMPTY_THREADS}
          comments={shownComments}
          viewed={viewed}
          fileActions={fileActions}
          registerRef={registerRef(file.path)}
          isVisible={seen.has(file.path)}
          bodyState={bodies?.stateOf({ path: file.path }) ?? 'loaded'}
          onRetryBody={bodies?.retry ?? null}
          isReadOnly={isReadOnly}
          isWhole={isWholeFile}
          focusThreadId={threadFocusOf.get(file.path) ?? null}
          onThreadFocused={clearPendingThread}
        />
      ))}
      {mountedCount < files.length ? (
        <div className="flex flex-col gap-2" aria-label="Loading more files">
          <Skeleton className="h-9 w-full rounded-md" />
          <span className="text-center text-meta tabular-nums text-muted-foreground">
            {mountedCount} of {files.length} files
          </span>
        </div>
      ) : null}
      {footer}
    </div>
  );

  const content = (
    <ThreadVisitHold.Provider value={visitHold.current}>
      {identifierPeek === null ? (
        body
      ) : (
        <PeekHost config={identifierPeek} files={files}>
          {body}
        </PeekHost>
      )}
    </ThreadVisitHold.Provider>
  );

  if (isPeek) {
    return (
      <ScrollFade className="min-h-0 flex-1" viewportRef={viewportRef} fadeSize={24}>
        <div className="px-3 pt-1">{content}</div>
      </ScrollFade>
    );
  }

  const isSplit = presentation === 'split';
  const end = (
    <>
      <DisplayMenu fit={fit} onLayout={setLayout} wrap={wrap} onWrap={setWrap} />
      {toolbarEnd}
    </>
  );
  const toolbar = <ToolbarRow start={toolbarStart} end={end} isRow={isSplit} />;

  if (presentation === 'inline') {
    return (
      <div data-slot="diff-view" className="flex min-w-0 flex-col gap-default">
        {toolbar}
        {belowToolbar}
        {content}
      </div>
    );
  }

  return (
    <PaneFrame
      isSplit={isSplit}
      columnWidth={columnWidth}
      viewportRef={viewportRef}
      head={
        <>
          {toolbar}
          {belowToolbar}
        </>
      }
    >
      {content}
    </PaneFrame>
  );
};
