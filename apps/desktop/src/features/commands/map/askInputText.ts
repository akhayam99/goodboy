type Params = {
  readonly input: unknown;
};

const MAX_LENGTH = 60;

const KEYS = ['command', 'file_path', 'path', 'url', 'pattern'] as const;

export const askInputText = ({ input }: Params): string | null => {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const record: { readonly [key: string]: unknown } = { ...input };
  const text = KEYS.map((key) => record[key]).find(
    (value): value is string => typeof value === 'string' && value.trim() !== '',
  );
  if (text === undefined) {
    return null;
  }
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > MAX_LENGTH ? `${flat.slice(0, MAX_LENGTH - 3)}...` : flat;
};
