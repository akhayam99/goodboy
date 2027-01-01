type Params<Value extends object> = {
  readonly value: Value;
};

type Counted<Value extends object> = Readonly<{
  value: Value;
  reads: () => number;
}>;

const isPlain = (value: unknown): value is object =>
  typeof value === 'object' &&
  value !== null &&
  (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype);

export const countedReads = <Value extends object>({ value }: Params<Value>): Counted<Value> => {
  const watched = new WeakMap<object, object>();
  let reads = 0;
  const get = (target: object, key: PropertyKey, receiver: unknown): unknown => {
    reads += 1;
    const found: unknown = Reflect.get(target, key, receiver);
    return isPlain(found) ? watch(found) : found;
  };
  const watch = (part: object): object => {
    const seen = watched.get(part);
    if (seen !== undefined) {
      return seen;
    }
    const proxy = new Proxy(part, { get });
    watched.set(part, proxy);
    return proxy;
  };
  return { value: new Proxy<Value>(value, { get }), reads: () => reads };
};
