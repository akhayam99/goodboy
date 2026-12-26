import { SELECTABLE_AGENT_ROLES } from '@goodboy/core/roles';
import type { AppStore } from '../../store/store';
import { ASSISTANT_NAME } from './ASSISTANT_NAME';
import { DEVELOPER_WORDS } from './developerWords';
import { spokenNamesOf } from './spokenNamesOf';
import { titleWordsOf } from './titleWordsOf';

type Params = {
  readonly state: AppStore;
};

type TitlesParams = {
  readonly titles: ReadonlyArray<string>;
};

export const MAX_VOCABULARY_NAMES = 96;
const MAX_PROJECTS = 16;
const MAX_TITLES = 12;
const MAX_NAME_CHARS = 40;
const AGENT_ROLE_NAMES: ReadonlyArray<string> = SELECTABLE_AGENT_ROLES;

const titlesOrWordsOf = ({ titles }: TitlesParams): ReadonlyArray<string> =>
  titles
    .filter((title) => title !== '')
    .slice(0, MAX_TITLES)
    .flatMap((title) =>
      title.length <= MAX_NAME_CHARS ? [title] : titleWordsOf({ titles: [title] }),
    );

export const vocabularyOf = ({ state }: Params): ReadonlyArray<string> => {
  const { projects, branches, sessionTitles, taskTitles } = spokenNamesOf({ state });
  return [
    ...new Set([
      ...projects.slice(0, MAX_PROJECTS),
      ASSISTANT_NAME,
      ...DEVELOPER_WORDS,
      ...titlesOrWordsOf({ titles: sessionTitles }),
      ...titlesOrWordsOf({ titles: taskTitles }),
      ...AGENT_ROLE_NAMES,
      ...branches,
      ...projects.slice(MAX_PROJECTS),
    ]),
  ].slice(0, MAX_VOCABULARY_NAMES);
};
