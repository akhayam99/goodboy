import { textLanguageOf } from './textLanguageOf';

type Params = {
  readonly said: string;
  readonly language: string | null;
  readonly recent: ReadonlyArray<string>;
};

const LONG_PHRASE_WORDS = 5;
const RECENT_PHRASES = 6;

export const replyLanguageOf = ({ said, language, recent }: Params): string | null => {
  const wordCount = said.split(/\s+/).filter((word) => word !== '').length;
  const written = wordCount >= LONG_PHRASE_WORDS ? textLanguageOf({ text: said }) : null;
  if (written !== null) {
    return written;
  }
  if (language !== null && wordCount >= LONG_PHRASE_WORDS) {
    return language;
  }
  const counts = new Map<string, number>();
  for (const seen of recent.slice(0, RECENT_PHRASES)) {
    counts.set(seen, (counts.get(seen) ?? 0) + 1);
  }
  const best = Math.max(0, ...counts.values());
  const leaders = [...counts].flatMap(([seen, count]) => (count === best ? [seen] : []));
  if (language !== null && leaders.includes(language)) {
    return language;
  }
  return leaders[0] ?? language;
};
