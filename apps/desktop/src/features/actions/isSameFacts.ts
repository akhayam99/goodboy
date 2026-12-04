type Params = {
  readonly previous: object | null;
  readonly next: object | null;
};

type ValueParams = {
  readonly a: unknown;
  readonly b: unknown;
};

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

const isSameValue = ({ a, b }: ValueParams): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => isSameValue({ a: item, b: b[index] }));
  }
  if (!isPlainObject(a) || !isPlainObject(b)) {
    return false;
  }
  const entries = Object.entries(a);
  return (
    entries.length === Object.keys(b).length &&
    entries.every(([key, value]) => Object.hasOwn(b, key) && isSameValue({ a: value, b: b[key] }))
  );
};

export const isSameFacts = ({ previous, next }: Params): boolean => {
  if (previous === null || next === null) {
    return previous === next;
  }
  return isSameValue({ a: { ...previous }, b: { ...next } });
};
