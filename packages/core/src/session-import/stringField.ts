type Params = {
  readonly record: Readonly<Record<string, unknown>> | null;
  readonly key: string;
};

export const stringField = ({ record, key }: Params): string | null => {
  if (record === null || !Object.hasOwn(record, key)) {
    return null;
  }
  const value = record[key];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
};
