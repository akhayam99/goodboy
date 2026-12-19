import { isRecord } from '@goodboy/types/helpers';

type KeysParams = {
  readonly raw: unknown;
};

const ALIASES: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
  ['role', ['job']],
  ['task', ['brief']],
  ['doneWhen', ['done-when', 'done_when', 'done']],
  ['retryOf', ['continue']],
];

type GivenParams = {
  readonly value: unknown;
};

const isGiven = ({ value }: GivenParams): boolean =>
  value !== undefined && value !== null && value !== '';

export const delegateChildKeysOf = ({ raw }: KeysParams): unknown => {
  if (!isRecord(raw)) {
    return raw;
  }
  const out: Record<string, unknown> = { ...raw };
  for (const [key, aliases] of ALIASES) {
    for (const alias of aliases) {
      if (!isGiven({ value: out[key] }) && isGiven({ value: raw[alias] })) {
        out[key] = raw[alias];
      }
    }
  }
  return out;
};
