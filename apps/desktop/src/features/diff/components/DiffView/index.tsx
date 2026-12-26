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
import { ScrollFade, Skeleton } from '@goodboy/ui';
import { useSnapToTop } from '../../hooks/useSnapToTop';
import type { DiffLayoutMode } from '../../hooks/useDiffLayoutMode/diffLayoutMode';
import type { FileDiff } from '@goodboy/types';
import { useDiffLayoutMode } from '../../hooks/useDiffLayoutMode';
import { useActivePathNotice } from '../../hooks/useActivePathNotice';
import { effectiveDiffLayout } from '../../hooks/useDiffLayoutMode/effectiveDiffLayout';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { useScrollAnchor } from '../../../../shared/hooks/useScrollAnchor';

import { useDiffFindSource } from '../../hooks/useDiffFindSource';
import { useFollowScroll } from '../../hooks/useFollowScroll';
import { useRequestSeenBodies } from '../../hooks/useRequestSeenBodies';
import type { FileSidesLoader } from '../../hooks/useFileSides';
import { useCondensedHead } from '../../hooks/useCondensedHead';
import { TabEnd } from '../../../../shared/components/TabEnd';
import { LayoutButton } from '../LayoutButton';
import { PeekHost, type IdentifierPeekConfig } from '../IdentifierPeek/PeekHost';
import { readOnlyCommentsOf } from '../../lib/readOnlyComments';
import { threadsByFileOf } from '../../lib/threadsByFileOf';
import { LineDraftsContext, type LineDrafts } from '../../lineDraftsContext';
import { GroupedFile } from './GroupedFile';
import { GoneFileThreads } from './GoneFileThreads';
import { PaneFrame } from './PaneFrame';
import type { DiffBodies, DiffComments, DiffFileActions, DiffGroups } from './types';
import type { DiffReveal, DiffThread, DiffViewed } from './types';

export type { DiffComments } from './types';

const BATCH_SIZE = 20;
const SETTLE_FRAMES = 30;
const STABLE_FRAMES = 3;
const FILE_CARD_SELECTOR = '[data-file-card]';

type Props = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly bodies?: DiffBodies | null;
  readonly loadFileSides?: FileSidesLoader | null;
  readonly registerExpandAll?:
    ((path: string, expand: (() => Promise<void>) | null) => void) | null;
  readonly comments?: DiffComments | null;
  readonly viewed?: DiffViewed | null;
  readonly fileActions?: DiffFileActions | null;
  readonly groups?: DiffGroups | null;
  readonly focusPath?: string | null;
  readonly focusThreadId?: string | null;
  readonly focusLine?: number | null;
  readonly onFocusHandled?: () => void;
  readonly registerScroller?: (scroll: ((path: string) => void) | null) => void;
  readonly registerFileFocus?: (focus: ((path: string) => void) | null) => void;
  readonly onActivePathChange?: (path: string) => void;
  readonly presentation?: 'pane' | 'peek' | 'inline';
  readonly footer?: ReactNode;
  readonly isReadOnly?: boolean;
  readonly isWholeFile?: boolean;
  readonly head?: ReactNode;
  readonly controls?: ReactNode;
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
  viewed = null,
  fileActions = null,
  groups = null,
  focusPath = null,
  focusThreadId = null,
  focusLine = null,
  onFocusHandled,
  registerScroller,
  registerFileFocus,
  onActivePathChange,
  presentation = 'pane',
  footer,
  isReadOnly = false,
  isWholeFile = false,
  head = null,
  controls = null,
  columnWidth = 'column',
  identifierPeek = null,
}: Props) => {
  const isPeek = presentation === 'peek';
  const [savedLayout, setLayout] = useDiffLayoutMode();
  const inner = useElementWidth();
  const fit = effectiveDiffLayout({ preference: savedLayout, innerWidthPx: inner.width });
  const layout: DiffLayoutMode = isPeek ? 'unified' : fit.layout;
  const [mountedCount, setMountedCount] = useState(BATCH_SIZE);
  const setActivePath = useActivePathNotice({ onActivePathChange });
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const [reveal, setReveal] = useState<DiffReveal | null>(null);
  const clearReveal = useCallback(() => setReveal(null), []);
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
  const lineDrafts = useRef<LineDrafts>(new Map());
  const filesRef = useRef(files);
  filesRef.current = files;
  const pathsKey = useMemo(() => files.map((file) => file.path).join('\n'), [files]);

  const shownComments = useMemo<DiffComments | null>(
    () => (comments === null || !isReadOnly ? comments : readOnlyCommentsOf({ comments })),
    [comments, isReadOnly],
  );

  const threadsByFile = useMemo(
    () => threadsByFileOf({ threads: shownComments?.threads ?? EMPTY_THREADS }),
    [shownComments?.threads],
  );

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
  const releaseJump = useCallback(() => {
    lockedPath.current = null;
    cancelSettle();
  }, [cancelSettle]);

  const holdForJump = useCallback(() => lockedPath.current !== null, []);
  useScrollAnchor({
    viewportRef,
    rowSelector: FILE_CARD_SELECTOR,
    shouldHold: holdForJump,
  });
  useCondensedHead({ viewportRef, isOn: presentation === 'pane' });

  useFollowScroll({
    viewportRef,
    lockedPath,
    onTakeOver: releaseJump,
    onScrolled: syncActivePath,
  });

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
    if (focusPath === null || pathsKey === '') {
      return;
    }
    const target = matchPath(filesRef.current, focusPath);
    const hasSpot = target !== null && (focusThreadId !== null || focusLine !== null);
    setReveal(hasSpot ? { path: target, threadId: focusThreadId, line: focusLine } : null);
    onFocusHandled?.();
    if (target === null || (hasSpot && fileRefs.current.has(target))) {
      return;
    }
    if (focusFrame.current !== null) {
      cancelAnimationFrame(focusFrame.current);
    }
    focusFrame.current = requestAnimationFrame(() => {
      focusFrame.current = null;
      scrollToFile(target);
    });
  }, [focusLine, focusPath, focusThreadId, onFocusHandled, pathsKey, scrollToFile]);

  const setBody = useDiffFindSource({
    isOn: !isPeek,
    measureRef: inner.ref,
    fileRefs,
    files,
    wholePatch: bodies?.wholePatch,
    onReveal: ({ line: { path, spot } }) => {
      setReveal({ path, threadId: null, line: null, spot });
      bodies?.request({ path });
      if (!fileRefs.current.has(path)) {
        scrollToFile(path);
      }
    },
  });

  const body = (
    <LineDraftsContext.Provider value={lineDrafts.current}>
      <div ref={setBody} data-reading-region="" className="flex flex-col gap-default pb-6">
        {files.slice(0, mountedCount).map((file) => (
          <GroupedFile
            key={file.path}
            groups={groups}
            refOf={registerRef}
            file={file}
            loadFileSides={loadFileSides}
            registerExpandAll={trackExpandAll}
            layout={layout}
            threads={threadsByFile.get(file.path) ?? EMPTY_THREADS}
            comments={shownComments}
            viewedState={viewed?.stateOf(file) ?? null}
            onToggleViewed={viewed?.onToggle ?? null}
            since={isReadOnly ? null : (viewed?.sinceOf?.(file) ?? null)}
            fileActions={fileActions}
            isVisible={seen.has(file.path)}
            bodyState={bodies?.stateOf({ path: file.path }) ?? 'loaded'}
            onRetryBody={bodies?.retry ?? null}
            isReadOnly={isReadOnly}
            isWhole={isWholeFile}
            reveal={reveal?.path === file.path ? reveal : null}
            onRevealPlaced={releaseJump}
            onRevealed={clearReveal}
          />
        ))}
        {mountedCount < files.length ? (
          <div
            data-find-skip=""
            className="flex flex-col gap-default"
            aria-label="Loading more files"
          >
            <Skeleton className="h-9 w-full rounded-md" />
            <span className="text-center text-meta tabular-nums text-muted-foreground">
              {mountedCount} of {files.length} files
            </span>
          </div>
        ) : null}
        <GoneFileThreads
          comments={shownComments}
          focusThreadId={focusThreadId}
          onFocusHandled={onFocusHandled}
        />
        {footer}
      </div>
    </LineDraftsContext.Provider>
  );

  const content =
    identifierPeek === null ? (
      body
    ) : (
      <PeekHost config={identifierPeek} files={files}>
        {body}
      </PeekHost>
    );

  if (isPeek) {
    return (
      <ScrollFade className="min-h-0 flex-1" viewportRef={viewportRef} fadeSize={24}>
        <div className="px-3 pt-1">{content}</div>
      </ScrollFade>
    );
  }

  const ends = (
    <TabEnd>
      <LayoutButton fit={fit} onLayout={setLayout} />
      {controls}
    </TabEnd>
  );

  if (presentation === 'inline') {
    return (
      <div data-slot="diff-view" className="flex min-w-0 flex-col gap-default">
        {ends}
        {head}
        {content}
      </div>
    );
  }

  return (
    <>
      {ends}
      <PaneFrame columnWidth={columnWidth} viewportRef={viewportRef} head={head}>
        {content}
      </PaneFrame>
    </>
  );
};
