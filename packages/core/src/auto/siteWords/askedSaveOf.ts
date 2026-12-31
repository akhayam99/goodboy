import { LAST_MARKS, WRITTEN_ADDRESS } from './addressMarks';
import { clauseOf, type Clause } from './clauseOf';
import { isWaiting } from './isWaiting';
import { NAMED_FILE, PAGE_ADDRESS, PLACE_WORDS } from './placeWords';
import type { AskedSaveKind } from './saveVerbs';
import { isOnlyAsking } from './isOnlyAsking';
import { sentencesOf } from './sentencesOf';
import { withoutStartOf } from './withoutStartOf';
import { wordsOf } from './wordsOf';

export type AskedSave = Readonly<{ sentence: string; kind: AskedSaveKind; hasFiles: boolean }>;

type Params = {
  readonly quote: string;
  readonly text: string;
};

type TextParams = Pick<Params, 'text'>;

type ClausesParams = {
  readonly clauses: ReadonlyArray<Clause>;
};

const QUOTED = /["\u201c\u201d\u201e\u00ab\u00bb`]|(?:^|\s)['\u2018]/u;
const SAID = /:(?:\s|$)/;
const CLAUSE_BREAK = /[,;]\s|\s(?:and|then|e|poi|y|luego|et|puis|und|dann|depois)\s/iu;
const FILE_NAME = /(?<![\w./-])[\w-]+\.[a-z][a-z0-9]{0,7}(?![\w/-])/gi;

const markedTextOf = ({ text }: TextParams): string =>
  text
    .replaceAll(
      WRITTEN_ADDRESS,
      (address) => `${PAGE_ADDRESS}${LAST_MARKS.exec(address)?.[0] ?? ''}`,
    )
    .replaceAll(FILE_NAME, NAMED_FILE);

const clauseWordsOf = ({ text }: TextParams): ReadonlyArray<ReadonlyArray<string>> => {
  const pieces: Array<ReadonlyArray<string>> = [];
  for (const piece of text.split(CLAUSE_BREAK)) {
    const words = withoutStartOf({ words: wordsOf({ text: piece }) });
    const last = pieces.at(-1);
    if (last !== undefined && PLACE_WORDS.article.has(words[0] ?? '')) {
      pieces[pieces.length - 1] = [...last, ...words];
      continue;
    }
    if (words.length > 0) {
      pieces.push(words);
    }
  }
  return pieces;
};

const clausesOf = ({ text }: TextParams): ReadonlyArray<Clause> | null => {
  const marked = markedTextOf({ text });
  if (isOnlyAsking({ text: marked }) || QUOTED.test(marked) || SAID.test(marked)) {
    return null;
  }
  const clauses = clauseWordsOf({ text: marked }).map((words) => clauseOf({ words }));
  const known = clauses.filter((clause) => clause !== null);
  return known.length === clauses.length ? known : null;
};

const isAboutTheAddress = ({ clauses }: ClausesParams): boolean => {
  const isOpened = clauses.some((clause) => clause.act === 'open' && clause.hasAddress);
  const isOnlyRead = clauses.some((clause) => clause.act === 'read' && clause.hasAddress);
  return clauses.every(
    (clause) => clause.act !== 'save' || clause.hasAddress || (isOpened && !isOnlyRead),
  );
};

export const askedSaveOf = ({ quote, text }: Params): AskedSave | null => {
  const quoted = wordsOf({ text: quote }).join(' ');
  const sentences = sentencesOf({ text });
  const sentence = sentences.find((candidate) => wordsOf({ text: candidate }).join(' ') === quoted);
  if (quoted === '' || sentence === undefined || isWaiting({ text: markedTextOf({ text }) })) {
    return null;
  }
  const read = sentences.map((each) => clausesOf({ text: each }));
  const all = read.filter((clauses) => clauses !== null).flat();
  if (read.includes(null) || !isAboutTheAddress({ clauses: all })) {
    return null;
  }
  const saves = (clausesOf({ text: sentence }) ?? []).filter((clause) => clause.act === 'save');
  const kind = saves.filter((clause) => clause.kind !== 'save').at(-1)?.kind ?? saves[0]?.kind;
  if (kind === undefined) {
    return null;
  }
  return { sentence, kind, hasFiles: saves.some((clause) => clause.hasFiles) };
};
