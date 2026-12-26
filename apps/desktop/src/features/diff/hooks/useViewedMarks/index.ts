import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiffView, MountId, SessionId } from '@goodboy/types';
import type { DiffViewed } from '../../components/DiffView/types';
import { fileContentsOf, type FileContentOf } from '../../lib/fileContentsOf';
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
  readonly bodyContentOf: FileContentOf | null;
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
  bodyContentOf,
}: Params): DiffViewed => {
  const key = reviewedKeyOf({ sessionId, view, mountId });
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
    setMarks({
      key,
      saved: saveReviewedContents({ key, current: saved, contents }),
      waiting: new Set([...waiting].filter((path) => !contents.has(path))),
    });
  }, [contentOf, key, readAgain]);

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

  const onToggle = useCallback<DiffViewed['onToggle']>(
    ({ path }, isViewed) => {
      const { waiting, saved } = marksRef.current;
      const content = isViewed ? contentOf({ path }) : null;
      const others = [...waiting].filter((candidate) => candidate !== path);
      const isUnread = isViewed && content === null;
      if (isUnread && isFailed) {
        return;
      }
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
    [contentOf, isFailed, key],
  );

  return useMemo<DiffViewed>(() => ({ stateOf, onToggle }), [onToggle, stateOf]);
};
