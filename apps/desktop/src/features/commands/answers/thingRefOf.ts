import { THING_KINDS, type ThingRef } from './thingRef';

type Params = {
  readonly value: string;
};

export const thingRefOf = ({ value }: Params): ThingRef | null => {
  const at = value.indexOf(':');
  const kind = THING_KINDS.find((candidate) => candidate === value.slice(0, at));
  const id = value.slice(at + 1);
  return at <= 0 || kind === undefined || id === '' ? null : { kind, id };
};
