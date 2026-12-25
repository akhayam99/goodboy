import { sitesNamedIn } from './sitesNamedIn';
import { siteTokensOf } from './siteTokensOf';

type Params = {
  readonly text: string;
};

export type SiteAsk = {
  readonly url: string;
  readonly isWholePhrase: boolean;
};

const GO_WORDS: ReadonlySet<string> = new Set([
  'apri',
  'aprimi',
  'apre',
  'aprire',
  'aprirmi',
  'vai',
  'andiamo',
  'portami',
  'portarmi',
  'collegati',
  'collegarti',
  'collega',
  'connettiti',
  'connetti',
  'accedi',
  'accedere',
  'entra',
  'carica',
  'mostrami',
  'mostrarmi',
  'open',
  'go',
  'take',
  'bring',
  'sign',
  'log',
  'login',
  'connect',
  'load',
  'visit',
  'show',
]);

const GLUE_WORDS: ReadonlySet<string> = new Set([
  'a',
  'ad',
  'al',
  'alla',
  'su',
  'sul',
  'in',
  'nel',
  'il',
  'lo',
  'la',
  'l',
  'un',
  'una',
  'mi',
  'puoi',
  'riesci',
  'potresti',
  'voglio',
  'vorrei',
  'fammi',
  'fare',
  'vedere',
  'e',
  'poi',
  'di',
  'del',
  'con',
  'mio',
  'ora',
  'ok',
  'okay',
  'si',
  'allora',
  'pure',
  'per',
  'favore',
  'piacere',
  'cortesia',
  'accesso',
  'sito',
  'pagina',
  'interno',
  'scheda',
  'nuova',
  'nuovo',
  'browser',
  'web',
  'goodboy',
  'tab',
  'the',
  'to',
  'into',
  'on',
  'up',
  'me',
  'my',
  'can',
  'could',
  'you',
  'please',
  'now',
  'site',
  'website',
  'page',
  'new',
  'and',
  'let',
  'account',
]);

const NOT_WORDS: ReadonlySet<string> = new Set([
  'non',
  'not',
  'don',
  'dont',
  'never',
  'mai',
  'senza',
]);
const JOIN_WORDS: ReadonlySet<string> = new Set(['e', 'poi', 'and', 'then']);
const THIS_ON_A_SITE: ReadonlySet<string> = new Set(['apri', 'aprimi', 'open']);
const CLAUSE = /[.;!?]|\s(?:ma|but)\s/u;
const REACH_WORDS = 6;
const NOT_REACH_WORDS = 4;
const CANNOT_STEM = 'riesc';

type TokensParams = {
  readonly tokens: ReadonlyArray<string>;
};

type LastParams = TokensParams & {
  readonly words: ReadonlySet<string>;
};

const lastOf = ({ tokens, words }: LastParams): number =>
  tokens.reduce((last, token, index) => (words.has(token) ? index : last), -1);

const isPlain = ({ tokens }: TokensParams): boolean =>
  tokens.every((token) => GLUE_WORDS.has(token) || GO_WORDS.has(token));

const isNegated = ({ tokens }: TokensParams): boolean => {
  const near = tokens.slice(-NOT_REACH_WORDS);
  const at = lastOf({ tokens: near, words: NOT_WORDS });
  return at >= 0 && near[at + 1]?.startsWith(CANNOT_STEM) !== true;
};

const beforeJoinOf = ({ tokens }: TokensParams): ReadonlyArray<string> => {
  const at = tokens.findIndex((token) => JOIN_WORDS.has(token));
  return at < 0 ? tokens : tokens.slice(0, at);
};

export const siteAskOf = ({ text }: Params): SiteAsk | null => {
  if (sitesNamedIn({ text }).length !== 1) {
    return null;
  }
  const clauses = text.split(CLAUSE).filter((clause) => siteTokensOf({ text: clause }).length > 0);
  const asks = clauses.flatMap((clause) => {
    const tokens = siteTokensOf({ text: clause });
    return sitesNamedIn({ text: clause }).flatMap(({ site, from, to }): ReadonlyArray<SiteAsk> => {
      const start = Math.max(0, from - REACH_WORDS);
      const goAt = lastOf({ tokens: tokens.slice(start, from), words: GO_WORDS }) + start;
      const go = tokens[goAt];
      if (goAt < start || go === undefined || isNegated({ tokens: tokens.slice(0, goAt) })) {
        return [];
      }
      const between = tokens.slice(goAt + 1, from);
      const after = tokens.slice(to);
      const isThisOnASite =
        THIS_ON_A_SITE.has(go) && between.length === 1 && ['su', 'on'].includes(between[0] ?? '');
      const isSite =
        !isThisOnASite &&
        isPlain({ tokens: between }) &&
        isPlain({ tokens: beforeJoinOf({ tokens: after }) });
      if (!isSite) {
        return [];
      }
      const rest = [...tokens.slice(0, goAt), ...after];
      return [{ url: site.url, isWholePhrase: clauses.length === 1 && isPlain({ tokens: rest }) }];
    });
  });
  return asks[0] ?? null;
};
