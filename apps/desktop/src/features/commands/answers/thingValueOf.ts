import type { ThingRef } from './thingRef';

export const thingValueOf = ({ kind, id }: ThingRef): string => `${kind}:${id}`;
