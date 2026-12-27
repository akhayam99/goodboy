import { useLayoutEffect, useRef, useState } from 'react';
import { Button, ScrollFade } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { WaitingItem } from '../model/waitingOf';
import { openBoard } from '../openBoard';
import { listKeyDownOf } from '../listKeyDownOf';
import { WaitingRow } from './WaitingRow';

type PickParams = {
  readonly item: WaitingItem;
};

type Props = {
  readonly id: string;
  readonly items: ReadonlyArray<WaitingItem>;
  readonly openId: SessionId | null;
  readonly onPick: (params: PickParams) => void;
};

const LIST_LIMIT = 9;

export const WaitingList = ({ id, items, openId, onPick }: Props) => {
  const hidden = items.length - LIST_LIMIT;
  const boxRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<number | null>(null);
  useLayoutEffect(() => setRoom(boxRef.current?.offsetHeight ?? null), []);
  return (
    <div
      ref={boxRef}
      id={id}
      data-home-list="waiting"
      style={room === null ? undefined : { height: room }}
      className="relative -left-3 w-[calc(100%+24px)] min-w-0"
    >
      <ScrollFade
        className={room === null ? undefined : 'h-full'}
        isPageScroller={false}
        fadeSize="h-6"
      >
        <div className="flex min-w-0 flex-col">
          <ul
            aria-label="What waits for you"
            onKeyDown={(event) => listKeyDownOf({ event })}
            className="flex min-w-0 flex-col"
          >
            {items.slice(0, LIST_LIMIT).map((item) => (
              <WaitingRow
                key={item.sessionId}
                item={item}
                isOpen={item.sessionId === openId}
                onPick={onPick}
              />
            ))}
          </ul>
          {hidden > 0 ? (
            <span className="flex px-3">
              <Button size="sm" variant="quiet" isFlush onClick={openBoard}>
                {`${hidden} more on the Board`}
              </Button>
            </span>
          ) : null}
        </div>
      </ScrollFade>
    </div>
  );
};
