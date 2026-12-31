import { NAMED_FILE, PLACE_WORDS } from './placeWords';
import { ATTACH_VERBS, SAVE_VERBS, WRITE_VERBS } from './saveVerbs';
import { wordSetOf } from './wordSetOf';

type Params = {
  readonly words: ReadonlyArray<string>;
  readonly canBeIt: boolean;
};

type RestParams = Pick<Params, 'words'>;

type AtParams = RestParams & {
  readonly at: number;
};

const { article, into, part, of, page, elsewhere, it, state } = PLACE_WORDS;

const NOUNS_TOO = wordSetOf({ lines: ['post comment change update set modifica'] });

const isPageAt = ({ words, at }: AtParams): boolean => page.has(words[at] ?? '');

const isIntoAt = ({ words, at }: AtParams): boolean => {
  const word = words[at] ?? '';
  return into.has(word) || (word === 'a' && article.has(words[at + 1] ?? ''));
};

const isPageNext = ({ words }: RestParams): boolean => {
  const at = words.findIndex((word) => !article.has(word) && !part.has(word) && !of.has(word));
  return at >= 0 && (isPageAt({ words, at }) || isPageAt({ words, at: at + 1 }));
};

const isIntoPage = ({ words }: RestParams): boolean =>
  words.some((_word, at) => isIntoAt({ words, at }) && isPageNext({ words: words.slice(at + 1) }));

const isPageItself = ({ words }: RestParams): boolean => {
  const named = article.has(words[0] ?? '') ? words.slice(1) : words;
  const isNearly = isPageAt({ words: named, at: 1 }) && !of.has(named[0] ?? '');
  return isPageAt({ words: named, at: 0 }) || isNearly;
};

export const pointsAtPage = ({ words, canBeIt }: Params): boolean => {
  const [verb = '', next, ...more] = words;
  const isAttaching = ATTACH_VERBS.has(verb);
  if (words.some((word) => elsewhere.has(word) || state.has(word))) {
    return false;
  }
  if (words.includes(NAMED_FILE) && !isAttaching) {
    return false;
  }
  if (NOUNS_TOO.has(verb) && !article.has(next ?? '') && !it.has(next ?? '')) {
    return false;
  }
  if (next === undefined || (it.has(next) && more.length === 0)) {
    return canBeIt;
  }
  const rest = words.slice(1);
  if (SAVE_VERBS.reply.has(verb) && isIntoAt({ words, at: 1 })) {
    return true;
  }
  const shouldNamePlace = isAttaching || WRITE_VERBS.has(verb);
  return isIntoPage({ words: rest }) || (!shouldNamePlace && isPageItself({ words: rest }));
};
