import { hasForeignLink } from '../../mail/work/hasForeignLink';
import { isPlainCount } from './isPlainCount';
import type { TeamChatTurn } from './teamChatTypes';
import { withoutCode } from './withoutCode';
import { withoutReadTasks } from './withoutReadTasks';

type TextParams = { readonly text: string };

type TurnParams = { readonly turn: TeamChatTurn };

type Params = TextParams & {
  readonly known: string;
  readonly heard: ReadonlyArray<TeamChatTurn>;
};

const WORD = /[\p{L}\p{N}_-]+/gu;
const NUMBER = /\d+(?:[.,:]\d+)*/g;
const IN_GROUPS = /(?<![\d.,])\d{1,3}(?:[ \u00a0\u202f'’]\d{3})+(?!\d)/g;
const MARK = /[*_~]{1,3}/g;
const IN_SLACK = /^(?:here|channel|threads?)(?::|$)/;

const digitsOf = ({ text }: TextParams): string => text.replace(/\D/g, '');

const wordsWithNumbersOf = ({ text }: TextParams): ReadonlyArray<string> => [
  ...[...text.matchAll(IN_GROUPS)].map(([found]) => digitsOf({ text: found })),
  ...[...text.matchAll(WORD)]
    .map(([found]) => found.toLowerCase())
    .filter((word) => /\d/.test(word) && /\D/.test(word)),
];

const numbersOf = ({ text }: TextParams): ReadonlySet<string> =>
  new Set([
    ...[...text.matchAll(NUMBER)].map(([found]) => digitsOf({ text: found })),
    ...wordsWithNumbersOf({ text }),
  ]);

const guardedOf = ({ text }: TextParams): ReadonlyArray<string> => [
  ...[...text.matchAll(NUMBER)]
    .filter(({ 0: found, index }) => !isPlainCount({ text, from: index, to: index + found.length }))
    .map(([found]) => digitsOf({ text: found })),
  ...wordsWithNumbersOf({ text }),
];

const hasReadPrivate = ({ turn: { sources, check } }: TurnParams): boolean =>
  check?.found != null || sources.some(({ key, read }) => read !== 'none' && !IN_SLACK.test(key));

export const hasPrivateFact = ({ text, known, heard }: Params): boolean => {
  const turns = heard.filter(({ hasMeeting }) => !hasMeeting);
  if (!turns.some((turn) => hasReadPrivate({ turn }))) {
    return false;
  }
  const said = turns.flatMap(({ answer, check }) => [answer ?? '', check?.found ?? '']);
  const told = numbersOf({ text: said.join('\n') });
  const allowed = [known, ...heard.map(({ question }) => question)].join('\n');
  const open = numbersOf({ text: allowed });
  const plain = withoutReadTasks({ text, turns }).replace(MARK, '');
  return (
    hasForeignLink({ text, allowed, isAboutCode: true }) ||
    hasForeignLink({ text: withoutCode({ text }), allowed }) ||
    guardedOf({ text: plain }).some((number) => told.has(number) && !open.has(number))
  );
};
