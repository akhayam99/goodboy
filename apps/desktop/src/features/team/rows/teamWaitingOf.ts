import type { TeamRow } from './teamRowTypes';

type Params = {
  readonly rows: ReadonlyArray<TeamRow>;
};

type Waiting = {
  readonly count: number;
  readonly hasNew: boolean;
};

export const teamWaitingOf = ({ rows }: Params): Waiting => {
  const waiting = rows.filter((row) => row.place === 'forYou');
  return { count: waiting.length, hasNew: waiting.some((row) => row.isNew) };
};
