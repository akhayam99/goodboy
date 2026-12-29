type JoinParams<T> = {
  readonly key: string;
  readonly read: () => Promise<T>;
};

type JoinedReads<T> = {
  readonly join: (params: JoinParams<T>) => Promise<T>;
  readonly forget: () => void;
};

export const createJoinedReads = <T>(): JoinedReads<T> => {
  const onTheirWay = new Map<string, Promise<T>>();

  const join = ({ key, read }: JoinParams<T>): Promise<T> => {
    const known = onTheirWay.get(key);
    if (known !== undefined) {
      return known;
    }
    const started = read().finally(() => {
      if (onTheirWay.get(key) === started) {
        onTheirWay.delete(key);
      }
    });
    onTheirWay.set(key, started);
    return started;
  };

  return { join, forget: () => onTheirWay.clear() };
};
