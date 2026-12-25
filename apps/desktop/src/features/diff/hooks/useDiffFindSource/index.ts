import { useCallback, useEffect, useRef, type RefCallback, type RefObject } from 'react';
import type { FileDiff } from '@goodboy/types';
import { findSources } from '../../../../shared/lib/findSources';
import type { FindLine, FindLookup, FindSource } from '../../../../shared/lib/findSources/types';
import { findLinesOf } from '../../lib/findLinesOf';

type Params = {
  readonly isOn: boolean;
  readonly measureRef: RefCallback<HTMLElement>;
  readonly fileRefs: RefObject<ReadonlyMap<string, HTMLElement>>;
  readonly files: ReadonlyArray<FileDiff>;
  readonly wholePatch: string | null | undefined;
  readonly onReveal: FindSource['reveal'];
};

type LookupParams = {
  readonly cards: ReadonlyMap<string, HTMLElement>;
};

const lookupIn = ({ cards }: LookupParams): FindLookup => {
  const spotsOfCard = new Map<string, ReadonlyMap<string, Element>>();
  const spotsOf = ({ path }: FindLine): ReadonlyMap<string, Element> => {
    const known = spotsOfCard.get(path);
    if (known !== undefined) {
      return known;
    }
    const found = [...(cards.get(path)?.querySelectorAll('[data-find-line]') ?? [])];
    const spots = new Map(
      found.map((element) => [element.getAttribute('data-find-line') ?? '', element] as const),
    );
    spotsOfCard.set(path, spots);
    return spots;
  };
  return {
    elementOf: ({ line }) => spotsOf(line).get(line.spot) ?? null,
    cardOf: ({ line }) => cards.get(line.path) ?? null,
  };
};

export const useDiffFindSource = ({
  isOn,
  measureRef,
  fileRefs,
  files,
  wholePatch,
  onReveal,
}: Params): RefCallback<HTMLElement> => {
  const rootRef = useRef<HTMLElement | null>(null);
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;

  useEffect(() => {
    if (!isOn) {
      return;
    }
    let lines: ReadonlyArray<FindLine> | null = null;
    return findSources.register({
      source: {
        root: () => rootRef.current,
        lines: () => {
          lines ??= findLinesOf({ files, wholePatch });
          return lines;
        },
        lookup: () => lookupIn({ cards: fileRefs.current }),
        reveal: ({ line }) => onRevealRef.current({ line }),
      },
    });
  }, [fileRefs, files, isOn, wholePatch]);

  return useCallback(
    (node) => {
      rootRef.current = node;
      measureRef(node);
    },
    [measureRef],
  );
};
