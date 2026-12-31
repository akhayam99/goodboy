import { NAMED_FILE, PAGE_ADDRESS, PLACE_WORDS } from './placeWords';
import {
  ADD_VERBS,
  ATTACH_VERBS,
  OPEN_VERBS,
  READ_VERBS,
  SAVE_VERBS,
  WRITE_VERBS,
  type AskedSaveKind,
} from './saveVerbs';
import { wordSetOf } from './wordSetOf';

type Words = ReadonlyArray<string>;

type Params = {
  readonly words: Words;
};

type RestParams = {
  readonly verb: string;
  readonly rest: Words;
};

export type Clause = Readonly<
  | { act: 'open' | 'read'; hasAddress: boolean }
  | { act: 'save'; kind: AskedSaveKind; hasFiles: boolean; hasAddress: boolean }
>;

type Shape = Readonly<{ kind: AskedSaveKind; hasFiles: boolean }>;

const MAX_THING_WORDS = 8;
const MAX_TAIL_WORDS = 12;

const { article, into, part, of, page, holder, it, thing, nearThing } = PLACE_WORDS;

const NOUNS_TOO = wordSetOf({ lines: ['post comment change update set modifica'] });
const WITH = wordSetOf({ lines: ['with con avec mit com'] });
const POINTERS = wordSetOf({
  lines: ['link links url reference riferimento collegamento enlace lien verweis'],
});
const REPLIES = wordSetOf({
  lines: ['comment reply commento risposta comentario respuesta commentaire reponse kommentar'],
});

const isPlaceOnly = ({ words }: Params): boolean => {
  const hasAddress = words.includes(PAGE_ADDRESS);
  return words.every(
    (word) =>
      [article, into, part, of, page, it].some((known) => known.has(word)) ||
      (hasAddress && holder.has(word)),
  );
};

const hasPage = ({ words }: Params): boolean => words.some((word) => page.has(word));

const isThing = ({ words }: Params): boolean => {
  const [first] = words;
  if (first === undefined) {
    return true;
  }
  const isNamed = article.has(first) || it.has(first) || thing.has(first) || nearThing.has(first);
  return (
    isNamed &&
    words.length <= MAX_THING_WORDS &&
    !words.some((word) => word === NAMED_FILE || word === PAGE_ADDRESS || POINTERS.has(word))
  );
};

const isFiles = ({ words }: Params): boolean =>
  words.some((word) => thing.has(word)) &&
  words.every((word) => article.has(word) || thing.has(word) || nearThing.has(word));

const placedThingOf = ({ words }: Params): Words | null => {
  const at = words.findIndex((word, index) => {
    const place = words.slice(index);
    return into.has(word) && isPlaceOnly({ words: place }) && hasPage({ words: place });
  });
  const named = at < 0 ? null : words.slice(0, at);
  return named !== null && isThing({ words: named }) ? named : null;
};

const isNewReply = ({ verb, rest }: RestParams): boolean => {
  const noun = article.has(rest[0] ?? '') ? rest[1] : rest[0];
  return (ADD_VERBS.has(verb) || WRITE_VERBS.has(verb)) && REPLIES.has(noun ?? '');
};

const plainKindOf = ({ verb }: Pick<RestParams, 'verb'>): AskedSaveKind | null =>
  (['publish', 'reply', 'send', 'save'] as const).find((kind) => SAVE_VERBS[kind].has(verb)) ??
  null;

const saveShapeOf = ({ verb, rest }: RestParams): Shape | null => {
  const kind = isNewReply({ verb, rest }) ? 'reply' : plainKindOf({ verb });
  if (kind === null) {
    return null;
  }
  const isGiving = ADD_VERBS.has(verb) || WRITE_VERBS.has(verb) || ATTACH_VERBS.has(verb);
  if (isPlaceOnly({ words: rest }) && (!isGiving || kind === 'reply')) {
    const isAboutPage = rest.length === 0 || it.has(rest[0] ?? '') || hasPage({ words: rest });
    return isAboutPage ? { kind, hasFiles: false } : null;
  }
  const given = kind === 'save' ? placedThingOf({ words: rest }) : null;
  if (given === null) {
    return null;
  }
  const isGivingFiles =
    ATTACH_VERBS.has(verb) || (ADD_VERBS.has(verb) && isFiles({ words: given }));
  return { kind, hasFiles: isGivingFiles };
};

const withoutTailOf = ({ words }: Params): Words | null => {
  const at = words.findIndex((word) => WITH.has(word));
  if (at < 0) {
    return words;
  }
  const tail = words.slice(at + 1);
  const isKnown = article.has(tail[0] ?? '') && tail.length <= MAX_TAIL_WORDS;
  return isKnown && !tail.includes(PAGE_ADDRESS) ? words.slice(0, at) : null;
};

export const clauseOf = ({ words }: Params): Clause | null => {
  const [verb = '', ...rest] = words;
  const hasAddress = rest.includes(PAGE_ADDRESS);
  if (OPEN_VERBS.has(verb) || READ_VERBS.has(verb)) {
    const act = OPEN_VERBS.has(verb) ? 'open' : 'read';
    return isPlaceOnly({ words: rest }) ? { act, hasAddress } : null;
  }
  if (NOUNS_TOO.has(verb) && !article.has(rest[0] ?? '') && !it.has(rest[0] ?? '')) {
    return null;
  }
  const head = withoutTailOf({ words: rest });
  const shape = head === null ? null : saveShapeOf({ verb, rest: head });
  if (head === null || shape === null) {
    return null;
  }
  const hasTail = head.length < rest.length;
  if (hasTail && (shape.kind === 'publish' || shape.kind === 'send')) {
    return null;
  }
  return { act: 'save', ...shape, hasAddress };
};
