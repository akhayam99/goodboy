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

type WordsParams = {
  readonly words: ReadonlyArray<string>;
};

export const MAX_VOCABULARY_NAMES = 96;
const MAX_PROJECTS = 16;
const MAX_WORDS = 12;
const MAX_WORDS_LETTERS = 120;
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

const firstWordsOf = ({ words }: WordsParams): ReadonlyArray<string> => {
  let letters = 0;
  return words.slice(0, MAX_WORDS).filter((word) => {
    letters += word.length;
    return letters <= MAX_WORDS_LETTERS;
  });
};

export const vocabularyOf = ({ state }: Params): ReadonlyArray<string> => {
  const { projects, branches, sessionTitles, taskTitles, words } = spokenNamesOf({ state });
  return [
    ...new Set([
      ...projects.slice(0, MAX_PROJECTS),
      ASSISTANT_NAME,
      ...DEVELOPER_WORDS,
      ...firstWordsOf({ words }),
      ...titlesOrWordsOf({ titles: sessionTitles }),
      ...titlesOrWordsOf({ titles: taskTitles }),
      ...AGENT_ROLE_NAMES,
      ...branches,
      ...projects.slice(MAX_PROJECTS),
      ...words,
    ]),
  ].slice(0, MAX_VOCABULARY_NAMES);
};
