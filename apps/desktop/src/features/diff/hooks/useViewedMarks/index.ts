import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiffView, MountId, SessionId } from '@goodboy/types';
import { ownValue } from '@goodboy/core/own-value';
import { saveViewedVersions } from '../../../worktree/saveViewedVersions';
import type { DiffViewed, SinceMark, ToggleAllParams } from '../../components/DiffView/types';
import { seenBlobOf } from '../../lib/seenBlobOf';
import { sinceMarkOf } from '../../lib/sinceMarkOf';
import { fileContentsOf, type FileContentOf } from '../../lib/fileContentsOf';
import {
  readReviewedMap,
  saveReviewedBlobs,
  reviewedKeyOf,
  saveReviewedContents,
  viewedStateOf,
  type ReviewedMap,
  type ViewedState,
} from '../../lib/reviewedFiles';

type Params = {
  readonly sessionId: SessionId | null;
  readonly view: DiffView;
  readonly mountId: MountId | null;
  readonly patch: string | null;
  readonly worktreePath: string | null;
  readonly scope?: string | null;
  readonly bodyContentOf?: FileContentOf | null;
};

type PathParams = {
  readonly path: string;
};

type KeyParams = {
  readonly key: string | null;
};

type Marks = {
  readonly key: string | null;
  readonly saved: ReviewedMap;
  readonly waiting: ReadonlySet<string>;
};

const NOTHING_WAITING: ReadonlySet<string> = new Set();

const marksOf = ({ key }: KeyParams): Marks => ({
  key,
  saved: readReviewedMap({ key }),
  waiting: NOTHING_WAITING,
});

export const useViewedMarks = ({
  sessionId,
  view,
  mountId,
  patch,
  worktreePath,
  scope = null,
  bodyContentOf = null,
}: Params): DiffViewed => {
  const key = reviewedKeyOf({ sessionId, view, mountId, scope });
  const [held, setMarks] = useState<Marks>(() => marksOf({ key }));
  const fresh = useMemo(() => marksOf({ key }), [key]);
  const marks = held.key === key ? held : fresh;
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const contentOf = useMemo(
    () => bodyContentOf ?? fileContentsOf({ patch }),
    [bodyContentOf, patch],
  );
  const isFailed = bodyContentOf !== null;

  const keepVersions = useCallback(
    async (contents: ReadonlyMap<string, string | null>): Promise<void> => {
      const paths = [...contents].flatMap(([path, content]) => (content === null ? [] : [path]));
      if (worktreePath === null || patch === null || view.kind === 'commit' || paths.length === 0) {
        return;
      }
      const saved = await saveViewedVersions({ worktreePath, paths });
      const blobs = Object.fromEntries(
        Object.entries(saved).filter(([path, blob]) => {
          const seen = seenBlobOf({ patch, path });
          return seen === null || blob.startsWith(seen);
        }),
      );
      if (Object.keys(blobs).length === 0) {
        return;
      }
      const latest = marksRef.current;
      if (latest.key !== key) {
        saveReviewedBlobs({ key, current: latest.saved, contents, blobs });
        return;
      }
      const next = {
        ...latest,
        saved: saveReviewedBlobs({ key, current: latest.saved, contents, blobs }),
      };
      marksRef.current = next;
      setMarks(next);
    },
    [key, patch, view.kind, worktreePath],
  );
  const keep = useCallback(
    (contents: ReadonlyMap<string, string | null>): void => {
      keepVersions(contents).catch((error: unknown) => {
        console.warn('[diff] the viewed version was not saved', error);
      });
    },
    [keepVersions],
  );

  const readAgain = useCallback(() => {
    const before = marksRef.current;
    const saved = key === null ? before.saved : readReviewedMap({ key });
    if (JSON.stringify(saved) !== JSON.stringify(before.saved)) {
      setMarks({ ...before, key, saved });
    }
  }, [key]);

  useEffect(() => {
    const listening = new AbortController();
    const { signal } = listening;
    window.addEventListener(
      'storage',
      (event) => {
        if (event.key === key || event.key === null) {
          readAgain();
        }
      },
      { signal },
    );
    window.addEventListener('focus', readAgain, { signal });
    return () => listening.abort();
  }, [key, readAgain]);

  useEffect(() => {
    const { waiting, saved } = marksRef.current;
    const contents = new Map(
      [...waiting].flatMap((path) => {
        const content = contentOf({ path });
        return content === null ? [] : [[path, content] as const];
      }),
    );
    if (contents.size === 0) {
      readAgain();
      return;
    }
    const next: Marks = {
      key,
      saved: saveReviewedContents({ key, current: saved, contents }),
      waiting: new Set([...waiting].filter((path) => !contents.has(path))),
    };
    marksRef.current = next;
    setMarks(next);
    keep(contents);
  }, [contentOf, keep, key, readAgain]);

  const stateOf = useCallback(
    ({ path }: PathParams): ViewedState => {
      const content = contentOf({ path });
      if (isFailed && content === null) {
        return 'unread';
      }
      return marks.waiting.has(path)
        ? 'checking'
        : viewedStateOf({ path, map: marks.saved, content });
    },
    [contentOf, isFailed, marks],
  );

  const onToggleAll = useCallback(
    ({ files, isViewed }: ToggleAllParams): void => {
      const { waiting, saved } = marksRef.current;
      const contents = new Map<string, string | null>();
      const nextWaiting = new Set(waiting);
      for (const { path } of files) {
        const content = isViewed ? contentOf({ path }) : null;
        const isUnread = isViewed && content === null;
        if (isUnread && isFailed) {
          continue;
        }
        if (isUnread && viewedStateOf({ path, map: saved, content }) === 'checking') {
          continue;
        }
        nextWaiting.delete(path);
        if (isUnread) {
          nextWaiting.add(path);
          continue;
        }
        contents.set(path, content);
      }
      const next: Marks = {
        key,
        saved:
          contents.size === 0 ? saved : saveReviewedContents({ key, current: saved, contents }),
        waiting: nextWaiting,
      };
      marksRef.current = next;
      setMarks(next);
      keep(contents);
    },
    [contentOf, isFailed, keep, key],
  );
  const onToggle = useCallback<DiffViewed['onToggle']>(
    (file, isViewed) => onToggleAll({ files: [file], isViewed }),
    [onToggleAll],
  );

  const sinceMarks = useRef(new Map<string, SinceMark>());
  const sinceOf = useCallback(
    ({ path }: PathParams): SinceMark | null => {
      const mark = ownValue({ table: marks.saved, key: path });
      if (mark === undefined || typeof mark === 'string') {
        return null;
      }
      const id = JSON.stringify([worktreePath, path, mark.at, mark.blob]);
      const since = sinceMarks.current.get(id) ?? sinceMarkOf({ mark, path, worktreePath });
      sinceMarks.current.set(id, since);
      return since;
    },
    [marks.saved, worktreePath],
  );

  return useMemo<DiffViewed>(
    () => ({ stateOf, onToggle, onToggleAll, sinceOf }),
    [onToggle, onToggleAll, sinceOf, stateOf],
  );
};
