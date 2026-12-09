import { trimSlugAtWord } from '@goodboy/core/slug';
import { extractAuxOutput } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';

const MIN_WORDS = 2;
const MAX_WORDS = 5;
const SLUG_MAX_LENGTH = 40;
const SLUG_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TICKET_IN_TEXT = /[A-Za-z]+-\d+/g;

type TicketParams = {
  readonly goal: string;
};

const ticketsOf = ({ goal }: TicketParams): ReadonlyArray<string> => [
  ...new Set((goal.match(TICKET_IN_TEXT) ?? []).map((ticket) => ticket.toLowerCase())),
];

type StripParams = {
  readonly words: ReadonlyArray<string>;
  readonly tickets: ReadonlyArray<string>;
};

const withoutTickets = ({ words, tickets }: StripParams): ReadonlyArray<string> => {
  const kept: Array<string> = [];
  let index = 0;
  while (index < words.length) {
    const pair = `${words[index] ?? ''}-${words[index + 1] ?? ''}`;
    if (tickets.includes(pair)) {
      index += 2;
      continue;
    }
    kept.push(words[index] ?? '');
    index += 1;
  }
  return kept;
};

type LineParams = {
  readonly text: string;
};

const answerLineOf = ({ text }: LineParams): string => {
  const line = text.split('\n').find((candidate) => candidate.trim() !== '') ?? '';
  return line
    .trim()
    .replace(/^[\s"'`]+|[\s"'`.]+$/g, '')
    .toLowerCase();
};

type Params = {
  readonly providerId: ProviderId;
  readonly stdout: string;
  readonly goal: string;
};

export const parseEnglishSlug = ({ providerId, stdout, goal }: Params): string | null => {
  const answer = answerLineOf({ text: extractAuxOutput({ providerId, stdout }).text });
  if (!SLUG_SHAPE.test(answer)) {
    return null;
  }
  const wordCount = answer.split('-').length;
  if (wordCount < MIN_WORDS || wordCount > MAX_WORDS) {
    return null;
  }
  const tickets = ticketsOf({ goal });
  const words = withoutTickets({ words: answer.split('-'), tickets });
  if (words.length === 0) {
    return null;
  }
  return trimSlugAtWord({
    value: [...tickets, ...words].join('-'),
    maxLength: SLUG_MAX_LENGTH,
  });
};
