const MAX_ENTRIES = 200;
const FAILURE_TTL_MS = 60_000;

type Entry = {
  readonly slug: string | null;
  readonly atMs: number;
};

type CachedEnglishSlug = {
  readonly slug: string | null;
};

type TextParams = {
  readonly text: string;
};

type WriteParams = TextParams & {
  readonly slug: string | null;
};

const entries = new Map<string, Entry>();

export const englishSlugCache = {
  read: ({ text }: TextParams): CachedEnglishSlug | undefined => {
    const key = text.trim();
    const entry = entries.get(key);
    if (entry === undefined) {
      return undefined;
    }
    if (entry.slug === null && Date.now() - entry.atMs > FAILURE_TTL_MS) {
      entries.delete(key);
      return undefined;
    }
    return { slug: entry.slug };
  },
  write: ({ text, slug }: WriteParams): void => {
    const key = text.trim();
    entries.delete(key);
    entries.set(key, { slug, atMs: Date.now() });
    if (entries.size > MAX_ENTRIES) {
      const oldest = entries.keys().next().value;
      if (oldest !== undefined) {
        entries.delete(oldest);
      }
    }
  },
};
