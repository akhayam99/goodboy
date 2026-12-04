const DESCRIPTION_MAX = 155;
const SENTENCE_END = /[.!?](?=\s|$)/g;
const SENTENCE_FLOOR = 70;
const ELLIPSIS = '...';

type Params = {
  readonly text: string;
  readonly topics?: readonly string[];
};

type TopicsParams = {
  readonly lead: string;
  readonly topics: readonly string[];
};

const withTopics = ({ lead, topics }: TopicsParams) =>
  topics
    .map((_, index) => `${lead} Covers ${topics.slice(0, topics.length - index).join(', ')}.`)
    .find((candidate) => candidate.length >= SENTENCE_FLOOR && candidate.length <= DESCRIPTION_MAX);

export const clipText = ({ text, topics = [] }: Params) => {
  if (text.length <= DESCRIPTION_MAX) {
    return text;
  }
  const ends = [...text.matchAll(SENTENCE_END)]
    .map((match) => (match.index ?? 0) + 1)
    .filter((end) => end <= DESCRIPTION_MAX);
  const lead = ends.length > 0 ? text.slice(0, Math.max(...ends)) : '';
  if (lead.length >= SENTENCE_FLOOR) {
    return lead;
  }
  const covered = lead === '' ? undefined : withTopics({ lead, topics });
  if (covered !== undefined) {
    return covered;
  }
  const cut = text.slice(0, DESCRIPTION_MAX - ELLIPSIS.length);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '')}${ELLIPSIS}`;
};
