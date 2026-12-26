import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import type { FileDiff, MountId, SessionId } from '@goodboy/types';
import type { DiffGroups, DiffThread, DiffViewed } from '../../components/DiffView/types';
import { ancestorIds, buildChangeTree, filterFiles, type ChangeTree } from '../../lib/changeTree';
import { commentToneOf } from '../../lib/commentToneOf';
import { NO_KINDS, type CommentKinds } from '../../lib/commentKinds';
import { groupedTreeOf } from '../../lib/groupedTreeOf';
import { useDiffSteps } from '../useDiffSteps';
import { useFilesOrder } from '../useFilesOrder';
import { useFoldState } from '../useFoldState';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly files: ReadonlyArray<FileDiff>;
  readonly threads: ReadonlyArray<DiffThread>;
  readonly viewed: DiffViewed;
  readonly focusPath: string | null;
};

type FilesOrderChoice = {
  readonly isByFolders: boolean;
  readonly onToggle: () => void;
};

export type FileReview = {
  readonly tree: ChangeTree;
  readonly allFiles: ReadonlyArray<FileDiff>;
  readonly query: string;
  readonly setQuery: (query: string) => void;
  readonly isLeftOnly: boolean;
  readonly setIsLeftOnly: (isLeftOnly: boolean) => void;
  readonly isFiltering: boolean;
  readonly clearFilters: () => void;
  readonly viewed: DiffViewed;
  readonly fileViewed: DiffViewed;
  readonly steps: ReadonlyArray<FileDiff>;
  readonly groups: DiffGroups;
  readonly order: FilesOrderChoice | null;
  readonly kindsOf: (path: string) => CommentKinds;
  readonly activePath: string | null;
  readonly setActivePath: (path: string) => void;
  readonly collapsed: ReadonlySet<string>;
  readonly toggleFolder: (id: string) => void;
  readonly jumpTo: (path: string) => void;
  readonly stepTo: (path: string) => void;
  readonly registerScroller: (scroll: ((path: string) => void) | null) => void;
  readonly registerFileFocus: (focus: ((path: string) => void) | null) => void;
  readonly focusFile: (path: string) => void;
};

const BIG_CHANGE_FILES = 60;

export const useFileReview = ({
  sessionId,
  mountId,
  files,
  threads,
  viewed: savedMarks,
  focusPath,
}: Params): FileReview => {
  const [query, setQuery] = useState('');
  const [isLeftOnly, setIsLeftOnly] = useState(false);
  const { stateOf } = savedMarks;
  const isFiltering = query.trim() !== '' || isLeftOnly;
  const [activePath, setActivePath] = useState<string | null>(null);
  const { isByFolders, toggleOrder } = useFilesOrder();
  const isBig = files.length > BIG_CHANGE_FILES;
  const isGrouped = isBig && !isByFolders;
  const { collapsed, toggleFolder, openFolders } = useFoldState({
    sessionId,
    mountId,
    files,
    isGrouped,
  });
  const scroller = useRef<((path: string) => void) | null>(null);
  const registerScroller = useCallback((scroll: ((path: string) => void) | null) => {
    scroller.current = scroll;
  }, []);
  const fileFocuser = useRef<((path: string) => void) | null>(null);
  const registerFileFocus = useCallback((focus: ((path: string) => void) | null) => {
    fileFocuser.current = focus;
  }, []);
  const focusFile = useCallback((path: string) => fileFocuser.current?.(path), []);

  const kindCounts = useMemo(() => {
    const counts = new Map<string, CommentKinds>();
    for (const thread of threads) {
      if (thread.isResolved) {
        continue;
      }
      const held = counts.get(thread.filePath) ?? NO_KINDS;
      const current = { ...held, tone: commentToneOf({ thread, current: held.tone }) };
      counts.set(
        thread.filePath,
        thread.source === 'host'
          ? {
              ...current,
              host: current.host + 1,
              hostLabel:
                thread.host === null ? current.hostLabel : REVIEW_SOURCE_LABEL[thread.host],
            }
          : { ...current, notes: current.notes + 1 },
      );
    }
    return counts;
  }, [threads]);
  const kindsOf = useCallback((path: string) => kindCounts.get(path) ?? NO_KINDS, [kindCounts]);
  const shownFiles = useMemo(() => {
    if (!isFiltering) {
      return files;
    }
    return filterFiles({ files: files, query }).filter(
      (file) => !isLeftOnly || stateOf(file) !== 'viewed',
    );
  }, [files, isFiltering, query, stateOf, isLeftOnly]);
  const tree = useMemo(
    () =>
      isGrouped ? groupedTreeOf({ files: shownFiles }) : buildChangeTree({ files: shownFiles }),
    [isGrouped, shownFiles],
  );
  const { steps, groups, viewed, landingOf } = useDiffSteps({
    tree,
    threads,
    viewed: savedMarks,
    activePath,
  });
  const pendingLanding = useRef<string | null>(null);
  useEffect(() => {
    const path = pendingLanding.current;
    if (path !== null && steps.some((file) => file.path === path)) {
      pendingLanding.current = null;
      scroller.current?.(path);
    }
  }, [steps]);
  const rowsRef = useRef(tree.rows);
  rowsRef.current = tree.rows;

  const clearFilters = useCallback(() => {
    setQuery('');
    setIsLeftOnly(false);
  }, []);

  const reveal = useCallback(
    (path: string) => openFolders(ancestorIds({ rows: rowsRef.current, path })),
    [openFolders],
  );

  const revealRef = useRef(reveal);
  revealRef.current = reveal;
  useEffect(() => {
    if (focusPath !== null) {
      revealRef.current(focusPath);
    }
  }, [focusPath, tree]);

  const jumpTo = useCallback(
    (path: string) => {
      const landing = landingOf({ path });
      setActivePath(landing);
      reveal(path);
      if (steps.some((file) => file.path === landing)) {
        scroller.current?.(landing);
        return;
      }
      pendingLanding.current = landing;
    },
    [landingOf, reveal, steps],
  );

  const stepTo = useCallback((path: string) => {
    setActivePath(path);
    scroller.current?.(path);
  }, []);

  return {
    tree,
    allFiles: files,
    query,
    setQuery,
    isLeftOnly,
    setIsLeftOnly,
    isFiltering,
    clearFilters,
    viewed,
    fileViewed: savedMarks,
    steps,
    groups,
    order: isBig ? { isByFolders, onToggle: toggleOrder } : null,
    kindsOf,
    activePath,
    setActivePath,
    collapsed,
    toggleFolder,
    jumpTo,
    stepTo,
    registerScroller,
    registerFileFocus,
    focusFile,
  };
};
