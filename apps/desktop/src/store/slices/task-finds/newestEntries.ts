type Params<Value> = {
  readonly entries: Readonly<Partial<Record<string, Value>>>;
  readonly key: string;
  readonly value: Value;
  readonly max: number;
};

export const newestEntries = <Value>({
  entries,
  key,
  value,
  max,
}: Params<Value>): Readonly<Partial<Record<string, Value>>> => {
  const { [key]: _replaced, ...others } = entries;
  const kept = Object.entries(others).slice(-(max - 1));
  return { ...Object.fromEntries(kept), [key]: value };
};
