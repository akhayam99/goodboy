import { useEffect, useState } from 'react';
import type { FileDiff } from '@goodboy/types';
import type { SinceMark } from '../../components/DiffView/types';

type Params = {
  readonly file: FileDiff;
  readonly mark: SinceMark | null;
  readonly isShown: boolean;
  readonly isWholeAsked: boolean;
};

type Read = {
  readonly file: FileDiff;
  readonly mark: SinceMark;
  readonly since: FileDiff | null;
};

export type SinceViewed = {
  readonly shown: FileDiff;
  readonly kind: 'whole' | 'reading' | 'since' | 'unknown';
  readonly at: number | null;
  readonly showWhole: () => void;
};

export const useSinceViewed = ({ file, mark, isShown, isWholeAsked }: Params): SinceViewed => {
  const [read, setRead] = useState<Read | null>(null);
  const [wholeFor, setWholeFor] = useState<SinceMark | null>(null);
  const isWhole = mark === null || wholeFor === mark;

  useEffect(() => {
    if (mark !== null && isWholeAsked) {
      setWholeFor(mark);
    }
  }, [isWholeAsked, mark]);

  useEffect(() => {
    if (mark === null || !mark.isKept || isWhole || !isShown) {
      return;
    }
    let isCancelled = false;
    void mark
      .read({ file })
      .catch((error: unknown) => {
        console.warn('[diff] what is new since the last look was not read', error);
        return null;
      })
      .then((since) => {
        if (!isCancelled) {
          setRead({ file, mark, since });
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [file, isShown, isWhole, mark]);

  const at = mark?.at ?? null;
  const showWhole = (): void => setWholeFor(mark);
  if (isWhole) {
    return { shown: file, kind: 'whole', at, showWhole };
  }
  if (!mark.isKept) {
    return { shown: file, kind: 'unknown', at, showWhole };
  }
  if (read === null || read.mark !== mark) {
    return { shown: file, kind: 'reading', at, showWhole };
  }
  return read.since === null
    ? { shown: file, kind: 'unknown', at, showWhole }
    : { shown: read.since, kind: 'since', at, showWhole };
};
