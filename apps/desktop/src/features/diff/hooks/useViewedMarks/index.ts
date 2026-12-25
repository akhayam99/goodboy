import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiffView, FileDiff, MountId, SessionId } from '@goodboy/types';
import type { DiffViewed } from '../../components/DiffView/types';
import { fileContentsOf } from '../../lib/fileContentsOf';
import {
  readReviewedMap,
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
};

type PathParams = {
  readonly path: string;
};

type Marks = {
  readonly key: string | null;
  readonly saved: ReviewedMap;
  readonly waiting: ReadonlySet<string>;
};

const NOTHING_WAITING: ReadonlySet<string> = new Set();

const marksOf = (key: string | null): Marks => ({
  key,
  saved: readReviewedMap({ key }),
  waiting: NOTHING_WAITING,
});

export const useViewedMarks = ({ sessionId, view, mountId, patch }: Params): DiffViewed => {
  const key = reviewedKeyOf({ sessionId, view, mountId });
  const [held, setMarks] = useState<Marks>(() => marksOf(key));
  const fresh = useMemo(() => marksOf(key), [key]);
  const marks = held.key === key ? held : fresh;
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const contentOf = useMemo(() => fileContentsOf({ patch }), [patch]);

  const readAgain = useCallback(() => {
    const before = marksRef.current;
    const saved = key === null ? before.saved : readReviewedMap({ key });
    if (JSON.stringify(saved) !== JSON.stringify(before.saved)) {
      setMarks({ ...before, key, saved });
    }
  }, [key]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) {
        readAgain();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', readAgain);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', readAgain);
    };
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
    setMarks({
      key,
      saved: saveReviewedContents({ key, current: saved, contents }),
      waiting: new Set([...waiting].filter((path) => !contents.has(path))),
    });
  }, [contentOf, key, readAgain]);

  const stateOf = useCallback(
    ({ path }: PathParams): ViewedState =>
      marks.waiting.has(path)
        ? 'checking'
        : viewedStateOf({ path, map: marks.saved, content: contentOf({ path }) }),
    [contentOf, marks],
  );

  const onToggle = useCallback(
    ({ path }: FileDiff, isViewed: boolean) => {
      const { waiting, saved } = marksRef.current;
      const content = isViewed ? contentOf({ path }) : null;
      const others = [...waiting].filter((candidate) => candidate !== path);
      const isUnread = isViewed && content === null;
      if (isUnread && viewedStateOf({ path, map: saved, content }) === 'checking') {
        return;
      }
      const next: Marks = isUnread
        ? { key, saved, waiting: new Set([...others, path]) }
        : {
            key,
            saved: saveReviewedContents({
              key,
              current: saved,
              contents: new Map([[path, content]]),
            }),
            waiting: new Set(others),
          };
      marksRef.current = next;
      setMarks(next);
    },
    [contentOf, key],
  );

  return useMemo<DiffViewed>(() => ({ stateOf, onToggle }), [onToggle, stateOf]);
};
