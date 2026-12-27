import type { Session } from '@goodboy/types';

type Params = {
  readonly session: Session;
  readonly lastTurnBySession: Readonly<Record<string, string>>;
};

export const activityAtOf = ({ session, lastTurnBySession }: Params): string => {
  const lastTurn = lastTurnBySession[session.id];
  return lastTurn !== undefined && lastTurn > session.updatedAt ? lastTurn : session.updatedAt;
};
