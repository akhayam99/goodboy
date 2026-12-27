import { useId, useState } from 'react';
import { Behind } from './Behind';
import { BriefSentence } from './BriefSentence';
import { homeNotes } from './homeNotes';
import type { useHomeModel } from './hooks/useHomeModel';
import type { PickUpModel } from './hooks/usePickUp';
import { useJoinMeeting } from './hooks/useJoinMeeting';
import type { HomeDoor } from './model/briefPart';
import { homeFailuresOf } from './model/homeFailuresOf';
import { ReadFailures } from './ReadFailures';

type Props = {
  readonly model: ReturnType<typeof useHomeModel>;
  readonly pickUp: PickUpModel;
  readonly isDayShown: boolean;
};

type BehindDoor = Exclude<HomeDoor, 'waiting'>;

const SHUT_DAY: ReadonlyArray<HomeDoor> = ['day'];

export const HomeRest = ({ model, pickUp, isDayShown }: Props) => {
  const { rest, restRef, ahead } = model;
  const { join, isJoining } = useJoinMeeting({});
  const [behind, setBehind] = useState<BehindDoor | null>(null);
  const behindId = useId();
  const isBehindShown =
    behind !== null &&
    !(isDayShown && behind === 'day') &&
    rest.some((part) => part.kind === 'door' && part.door === behind);
  const now = ahead.rows.find((row) => row.kind === 'meeting' && row.meeting.isNow);
  return (
    <div className="flex min-w-0 flex-col gap-default empty:hidden">
      {rest.length === 0 ? null : (
        <p ref={restRef} data-home-rest="" className="min-w-0 text-display text-muted-foreground">
          <BriefSentence
            parts={rest}
            openDoor={isBehindShown ? behind : null}
            {...(isDayShown && { shutDoors: SHUT_DAY })}
            listId={behindId}
            onDoor={({ door }) => {
              if (door !== 'waiting') {
                setBehind((was) => (was === door ? null : door));
              }
            }}
            isJoining={now?.kind === 'meeting' && isJoining({ meeting: now.meeting })}
            onNotes={homeNotes.open}
            onJoin={() => {
              if (now?.kind === 'meeting') {
                join({ meeting: now.meeting });
              }
            }}
          />
        </p>
      )}
      {isBehindShown ? <Behind key={behind} id={behindId} door={behind} model={model} /> : null}
      <ReadFailures failures={homeFailuresOf({ model, pickUp })} />
    </div>
  );
};
