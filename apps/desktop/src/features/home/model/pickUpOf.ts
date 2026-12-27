import type { Session, SessionStageInfo } from '@goodboy/types';
import { activityAtOf } from '../../../store/slices/session-view/activityAtOf';
import { sessionsByActivityOf } from '../../../store/slices/session-view/sortAndGroupSessions';
import { formatAge } from '../../../shared/utils/time/formatAge';
import { sessionNodeOf } from '../../session/sessionNode';

export const PICK_UP_LIMIT = 5;

export type PickUpItem = Readonly<{
  session: Session;
  info: SessionStageInfo;
  at: string;
  age: string;
}>;

export type PickUp = Readonly<{
  items: ReadonlyArray<PickUpItem>;
  hasMore: boolean;
}>;

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly infos: Readonly<Record<string, SessionStageInfo>>;
  readonly lastTurnBySession: Readonly<Record<string, string>>;
  readonly waitingIds: ReadonlySet<string>;
  readonly now: number;
};

type ItemParams = {
  readonly item: PickUpItem;
};

const unreadRankOf = ({ item }: ItemParams): number =>
  sessionNodeOf({ info: item.info, isArchived: false }).hasUnread ? 0 : 1;

export const pickUpOf = ({
  sessions,
  infos,
  lastTurnBySession,
  waitingIds,
  now,
}: Params): PickUp => {
  const items = sessionsByActivityOf({ sessions, lastTurnBySession }).flatMap(
    (session): ReadonlyArray<PickUpItem> => {
      const info = infos[session.id];
      const isLeft =
        info === undefined ||
        info.stage === 'done' ||
        session.archivedAt != null ||
        waitingIds.has(session.id);
      const at = activityAtOf({ session, lastTurnBySession });
      return isLeft ? [] : [{ session, info, at, age: formatAge({ from: at, now }) }];
    },
  );
  const placeByAge = new Map<string, number>();
  for (const { age } of items) {
    placeByAge.set(age, placeByAge.get(age) ?? placeByAge.size);
  }
  const sorted = [...items].sort((left, right) => {
    const byAge = (placeByAge.get(left.age) ?? 0) - (placeByAge.get(right.age) ?? 0);
    return byAge === 0 ? unreadRankOf({ item: left }) - unreadRankOf({ item: right }) : byAge;
  });
  return { items: sorted.slice(0, PICK_UP_LIMIT), hasMore: sorted.length > PICK_UP_LIMIT };
};
