import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { VoiceFocusRef } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { refRowOf, type RefRow } from '../../refRowOf';
import { refWatchOf } from '../../refWatchOf';

const NONE: RefRow = { tone: null, word: '', age: '' };

type Params = {
  readonly ref: VoiceFocusRef;
};

export const useRefRow = ({ ref }: Params): RefRow => {
  const sessionRow = useAppStore(
    useShallow((state) =>
      ref.kind === 'session' ? refRowOf({ ref, state, now: Date.now() }) : NONE,
    ),
  );
  const watched = useAppStore(useShallow((state) => refWatchOf({ ref, state })));
  const heldRow = useMemo(
    () =>
      watched.length === 0
        ? NONE
        : refRowOf({ ref, state: useAppStore.getState(), now: Date.now() }),
    [ref, watched],
  );
  return ref.kind === 'session' ? sessionRow : heldRow;
};
