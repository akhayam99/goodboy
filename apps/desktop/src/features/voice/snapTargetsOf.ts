import type { AppStore } from '../../store/store';
import { spokenNamesOf } from './spokenNamesOf';

type Params = {
  readonly state: AppStore;
};

const MAX_TITLES = 12;
const MAX_TITLE_CHARS = 80;

type TitleParams = {
  readonly titles: ReadonlyArray<string>;
};

const shortTitlesOf = ({ titles }: TitleParams): ReadonlyArray<string> =>
  titles
    .filter((title) => title.length > 0 && title.length <= MAX_TITLE_CHARS)
    .slice(0, MAX_TITLES);

export const snapTargetsOf = ({ state }: Params): ReadonlyArray<string> => {
  const { projects, branches, sessionTitles, taskTitles } = spokenNamesOf({ state });
  return [
    ...new Set([
      ...projects,
      ...branches,
      ...shortTitlesOf({ titles: sessionTitles }),
      ...shortTitlesOf({ titles: taskTitles }),
    ]),
  ];
};
