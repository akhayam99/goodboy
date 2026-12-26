import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { HomeSection } from './HomeSection';
import { WorkRow } from './WorkRow';

type Props = {
  readonly sessions: ReadonlyArray<Session>;
  readonly now: number;
};

const WORK_LIMIT = 6;

export const AtWork = ({ sessions, now }: Props) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? sessions : sessions.slice(0, WORK_LIMIT);
  const hidden = sessions.length - shown.length;
  return (
    <HomeSection label="At work">
      <ul className="flex min-w-0 flex-col">
        {shown.map((session) => (
          <WorkRow key={session.id} session={session} now={now} />
        ))}
      </ul>
      {hidden > 0 ? (
        <span className="flex">
          <Button size="sm" variant="quiet" isFlush onClick={() => setIsAll(true)}>
            {`${hidden} more at work`}
          </Button>
        </span>
      ) : null}
    </HomeSection>
  );
};
