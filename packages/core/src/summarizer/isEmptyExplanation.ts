type Params = {
  readonly topic: string | null;
  readonly title: string;
  readonly text: string;
};

type ClauseParams = {
  readonly clause: string;
};

type WordsParams = {
  readonly words: ReadonlyArray<string>;
};

const TOPIC_MARK = '#topic';
const REACH = 5;

const NO_VALUE: ReadonlySet<string> = new Set(['n/a', 'none', 'not applicable', 'nessuna']);

const NEGATION: ReadonlySet<string> = new Set([
  ...['no', 'not', 'never', 'nothing', 'none', 'without', 'cannot'],
  ...['nessun', 'nessuna', 'nessuno', 'non', 'niente', 'nulla', 'senza'],
]);

const QUESTION: ReadonlySet<string> = new Set([
  ...['why', 'how', 'what', 'when', 'where', 'which'],
  ...['perché', 'come', 'cosa', 'quando', 'dove', 'quale'],
]);

const TELLING: ReadonlySet<string> = new Set([
  ...['explain', 'explained', 'explains', 'explaining', 'explanation', 'explanations'],
  ...['discuss', 'discussed', 'discusses', 'discussing', 'discussion'],
  ...['mention', 'mentioned', 'mentions'],
  ...['spiega', 'spiegato', 'spiegata', 'spiegate', 'spiegati', 'spiegazione', 'spiegazioni'],
  ...['menziona', 'menzionato', 'menzionata', 'discusso', 'discussa'],
]);

const COVERING: ReadonlySet<string> = new Set([
  ...['cover', 'covers', 'covered', 'address', 'addresses', 'addressed'],
  ...['describe', 'describes', 'described', 'touch', 'touches', 'touched'],
  ...['tratta', 'trattato', 'trattata', 'affronta', 'affrontato', 'affrontata'],
  ...['descrive', 'descritto', 'descritta', 'tocca', 'toccato', 'toccata'],
]);

const SUBJECT_MATTER: ReadonlySet<string> = new Set([
  ...['information', 'info', 'details', 'detail', 'guidance', 'content'],
  ...['informazioni', 'informazione', 'dettagli', 'dettaglio'],
]);

const ABOUT: ReadonlySet<string> = new Set([
  ...['about', 'on', 'regarding', 'su', 'sul', 'sulla', 'sulle', 'sui', 'sugli'],
]);

const TOPIC_THING: ReadonlySet<string> = new Set([
  ...['content', 'topic', 'topics', 'concept', 'concepts', 'aspect', 'aspects', 'relevance'],
  ...['finding', 'findings'],
]);

const TURN: ReadonlySet<string> = new Set([
  ...['turn', 'turns', 'agent', 'conversation', 'session', 'exchange'],
  ...['turno', 'turni', 'agente', 'conversazione', 'sessione'],
]);

const WRITTEN: ReadonlySet<string> = new Set(['review', 'report', 'text', 'answer', 'findings']);

const CAUSE: ReadonlySet<string> = new Set([
  ...['because', 'cause', 'caused', 'due', 'perché', 'causa', 'dovuto', 'dovuta'],
]);

const FILLER: ReadonlySet<string> = new Set(['related', 'specific', 'relevant']);

const loweredOf = ({ clause }: ClauseParams): string =>
  clause.toLocaleLowerCase().replaceAll('’', "'").replaceAll("n't", ' not');

const clauseWordsOf = ({ clause }: ClauseParams): ReadonlyArray<string> =>
  clause.split(/[^\p{L}\p{N}]/u).filter((word) => word !== '');

const isNothingTold = ({ words }: WordsParams): boolean =>
  words.some((word, index) => {
    if (!NEGATION.has(word)) {
      return false;
    }
    const after = words.slice(index + 1, index + 1 + REACH);
    return after.some((next, offset) => {
      const following = after[offset + 1];
      if (following === 'by' || following === 'da') {
        return false;
      }
      if (TELLING.has(next)) {
        return true;
      }
      if (COVERING.has(next)) {
        return words.includes(TOPIC_MARK);
      }
      return SUBJECT_MATTER.has(next) && following !== undefined && ABOUT.has(following);
    });
  });

const isNoTopic = ({ words }: WordsParams): boolean => {
  const [first = '', second = '', third = ''] = words.filter((word) => !FILLER.has(word));
  if (!NEGATION.has(first)) {
    return false;
  }
  return ABOUT.has(second) || (second === TOPIC_MARK && TOPIC_THING.has(third));
};

type MarkParams = {
  readonly value: string;
  readonly topic: string | null;
};

type TopicAtParams = WordsParams & {
  readonly name: ReadonlyArray<string>;
};

const topicLengthAt = ({ words, name }: TopicAtParams): number => {
  if (name.length > 0 && name.every((part, offset) => words[offset] === part)) {
    return name.length;
  }
  const [acronym = ''] = name;
  const isSpelledOut =
    name.length === 1 &&
    acronym.length > 1 &&
    [...acronym].every((letter, offset) => words[offset]?.startsWith(letter) === true);
  return isSpelledOut ? acronym.length : 0;
};

const markedWordsOf = ({ value, topic }: MarkParams): ReadonlyArray<string> => {
  const words = clauseWordsOf({ clause: loweredOf({ clause: value }) });
  const name = clauseWordsOf({ clause: loweredOf({ clause: topic ?? '' }) });
  const marked: Array<string> = [];
  let index = 0;
  while (index < words.length) {
    const length = topicLengthAt({ words: words.slice(index), name });
    marked.push(length > 0 ? TOPIC_MARK : (words[index] ?? ''));
    index += Math.max(length, 1);
  }
  return marked;
};

const isTitleEmpty = ({ value, topic }: MarkParams): boolean => {
  if (NO_VALUE.has(loweredOf({ clause: value }).trim())) {
    return true;
  }
  const words = markedWordsOf({ value, topic });
  if (QUESTION.has(words[0] ?? '')) {
    return false;
  }
  return isNothingTold({ words }) || isNoTopic({ words });
};

const isTextEmpty = ({ value, topic }: MarkParams): boolean => {
  const [sentence = ''] = value.split(/[.!?;\n]/u);
  const words = markedWordsOf({ value: sentence, topic });
  if (words.some((word) => CAUSE.has(word))) {
    return false;
  }
  const isAboutTheTurn =
    words.some((word) => TURN.has(word)) ||
    (words.includes(TOPIC_MARK) && words.some((word) => WRITTEN.has(word)));
  const opening = words.slice(0, 3);
  const hasNoneAtStart =
    opening.some((word) => word === 'no' || word === 'nothing' || word === 'nessuna') &&
    !words.slice(0, 2).some((word) => QUESTION.has(word));
  return (isAboutTheTurn || hasNoneAtStart) && isNothingTold({ words });
};

export const isEmptyExplanation = ({ topic, title, text }: Params): boolean =>
  isTitleEmpty({ value: title, topic }) || isTextEmpty({ value: text, topic });
