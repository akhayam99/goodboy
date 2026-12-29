import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useScrollAnchor } from '../../../../shared/hooks/useScrollAnchor';
import type { TeamBoard } from '../../view/teamBoardOf';
import { heldOrderOf } from '../../view/heldOrderOf';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';

type Params = {
  readonly board: TeamBoard;
  readonly contentRef: RefObject<HTMLElement | null>;
};

type Held = {
  readonly forYou: ReadonlyArray<string>;
  readonly channels: ReadonlyArray<string>;
};

type Steady = {
  readonly board: TeamBoard;
  readonly hold: () => void;
  readonly release: () => void;
};

const ROW = '[data-team-row]';
const SCROLLER = '[data-scroll-viewport]';

export const useTeamSteady = ({ board, contentRef }: Params): Steady => {
  const viewportRef = useRef<HTMLElement | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const boardRef = useRef(board);
  boardRef.current = board;
  const isAtTop = useCallback(() => (viewportRef.current?.scrollTop ?? 0) <= 0, []);

  useLayoutEffect(() => {
    viewportRef.current = contentRef.current?.closest<HTMLElement>(SCROLLER) ?? null;
  }, [contentRef]);

  useScrollAnchor({ viewportRef, rowSelector: ROW, shouldHold: isAtTop });

  const hold = useCallback(
    () =>
      setHeld((current) => {
        const { forYou, busy } = boardRef.current;
        return (
          current ?? {
            forYou: forYou.map((row) => teamRowKeyOf(row)),
            channels: busy.map((entry) => entry.channel.channelId),
          }
        );
      }),
    [],
  );
  const release = useCallback(() => setHeld(null), []);

  return {
    board: {
      ...board,
      forYou: heldOrderOf({
        items: board.forYou,
        held: held?.forYou ?? null,
        keyOf: ({ item }) => teamRowKeyOf(item),
      }),
      busy: heldOrderOf({
        items: board.busy,
        held: held?.channels ?? null,
        keyOf: ({ item }) => item.channel.channelId,
      }),
    },
    hold,
    release,
  };
};
