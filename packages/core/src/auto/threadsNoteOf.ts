import { queryCallOf } from '../query-call/queryCallOf';
import { AUTO_HOST_ACTIONS_MAX } from './hostActionsMax';

type Params = {
  readonly isWindows: boolean;
};

export const threadsNoteOf = ({ isWindows }: Params): string =>
  `Read the review threads, their ids and whether each is resolved, with \`${queryCallOf({ isWindows })} github pr-comments\`: it reads every page. Never stop on a list that looks partial: read it again. At most ${AUTO_HOST_ACTIONS_MAX} marked actions run in one turn, so with more open threads write the first ${AUTO_HOST_ACTIONS_MAX} and say in your notes how many are left.`;
