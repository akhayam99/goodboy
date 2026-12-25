import { siteAskOf } from '../../commands/site/siteAskOf';
import { ALIAS_GROUPS } from './ALIAS_GROUPS';
import { wordsOf } from './wordsOf';

type Params = {
  readonly text: string;
  readonly skip: ReadonlySet<string>;
};

const ALIAS_FACTOR = 0.6;
const TICKET_KEY = /\b[A-Za-z]{2,}-\d+\b/u;
const TICKET_WORDS = 'task issue record tracker';
const SITE_WORDS = 'open website address browser';

const GROUPS: ReadonlyArray<ReadonlyArray<string>> = ALIAS_GROUPS.map((group) => [
  ...new Set(group.flatMap((term) => wordsOf({ text: term }))),
]);

export const queryOf = ({ text, skip }: Params): ReadonlyMap<string, number> => {
  const heard = [...new Set(wordsOf({ text }))].filter((word) => !skip.has(word));
  const query = new Map<string, number>(heard.map((word) => [word, 1]));
  const extra = [
    ...(TICKET_KEY.test(text) ? wordsOf({ text: TICKET_WORDS }) : []),
    ...(siteAskOf({ text }) === null ? [] : wordsOf({ text: SITE_WORDS })),
  ];
  for (const word of extra) {
    query.set(word, Math.max(query.get(word) ?? 0, 1));
  }
  for (const word of [...heard, ...extra]) {
    for (const group of GROUPS.filter((candidate) => candidate.includes(word))) {
      for (const sibling of group) {
        query.set(sibling, Math.max(query.get(sibling) ?? 0, ALIAS_FACTOR));
      }
    }
  }
  return query;
};
