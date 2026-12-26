import type { ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { SessionNeed } from '../../session/sessionNeedSurfaces';
import type { WaitingItem } from '../model/waitingOf';
import { openAttention } from '../openAttention';
import { openBoard } from '../openBoard';
import { HomeBlock } from '../HomeBlock';
import { OpenHead } from './OpenHead';
import { QueueRow } from './QueueRow';
import { queueKeyDownOf } from './queueKeyDownOf';

type PullParams = {
  readonly item: WaitingItem;
};

type Props = {
  readonly open: WaitingItem | null;
  readonly session: Session | null;
  readonly rest: ReadonlyArray<WaitingItem>;
  readonly ready: ReadonlyArray<WaitingItem>;
  readonly front?: ReactNode;
  readonly now: number;
  readonly onPull: (params: PullParams) => void;
};

const QUEUE_LIMIT = 4;

const openLabelOf = ({ item }: PullParams): string =>
  item.reason === 'pr-approved'
    ? `Open ${item.headline.split(' ')[0] ?? 'the pull request'}`
    : 'Open the session';

export const OpenBlock = ({ open, session, rest, ready, front = null, now, onPull }: Props) => {
  const shown = rest.slice(0, QUEUE_LIMIT);
  const hidden = rest.length - shown.length;
  const hasAside = shown.length > 0 || ready.length > 0;
  const openWhereItWaits = (): void => {
    if (open !== null && session !== null) {
      openAttention({ session, reason: open.reason });
    }
  };
  return (
    <HomeBlock
      label="What waits for you"
      aside={
        hasAside ? (
          <div
            onKeyDown={(event) => queueKeyDownOf({ event })}
            className="flex min-w-0 flex-col gap-default"
          >
            {shown.length === 0 ? null : (
              <ul aria-label="Next in line" className="flex min-w-0 flex-col">
                {shown.map((item) => (
                  <QueueRow key={item.sessionId} item={item} now={now} onPull={onPull} />
                ))}
              </ul>
            )}
            {hidden > 0 ? (
              <span className="flex">
                <Button size="sm" variant="quiet" isFlush onClick={openBoard}>
                  {`${hidden} more on the Board`}
                </Button>
              </span>
            ) : null}
            {ready.length === 0 ? null : (
              <ul aria-label="Ready to merge" className="flex min-w-0 flex-col">
                {ready.slice(0, QUEUE_LIMIT).map((item) => (
                  <QueueRow key={item.sessionId} item={item} now={now} onPull={onPull} />
                ))}
              </ul>
            )}
          </div>
        ) : null
      }
    >
      {open === null || session === null ? (
        front
      ) : (
        <SessionNeed
          key={open.sessionId}
          session={session}
          reason={open.reason}
          headline={open.headline}
          head={({ asker }) => (
            <OpenHead item={open} asker={asker} now={now} onOpen={openWhereItWaits} />
          )}
          openLabel={openLabelOf({ item: open })}
          onOpen={openWhereItWaits}
        />
      )}
    </HomeBlock>
  );
};
