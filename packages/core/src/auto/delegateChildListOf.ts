import { isRecord } from '@goodboy/types/helpers';

type ListParams = {
  readonly value: unknown;
};

const CHILD_KEYS = ['job', 'role', 'task', 'brief', 'continue', 'retryOf', 'revises'] as const;

export const delegateChildListOf = ({ value }: ListParams): ReadonlyArray<unknown> | null => {
  if (Array.isArray(value)) {
    return value;
  }
  if (!isRecord(value)) {
    return null;
  }
  const children = value['children'];
  if (Array.isArray(children)) {
    return children;
  }
  if (isRecord(children)) {
    return [children];
  }
  return CHILD_KEYS.some((key) => value[key] !== undefined) ? [value] : null;
};
