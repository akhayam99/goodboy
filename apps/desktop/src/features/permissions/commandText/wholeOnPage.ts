const counts = new Map<string, number>();

type KeyParams = {
  readonly id: string;
  readonly text: string;
};

const keyOf = ({ id, text }: KeyParams): string => `${id}\n${text}`;

export const wholeOnPage = {
  tell: ({ id, text }: KeyParams): (() => void) => {
    const key = keyOf({ id, text });
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return () => {
      const left = (counts.get(key) ?? 1) - 1;
      if (left === 0) {
        counts.delete(key);
        return;
      }
      counts.set(key, left);
    };
  },
  has: ({ id, text }: KeyParams): boolean => counts.has(keyOf({ id, text })),
} as const;
