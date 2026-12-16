import type { SessionStageInfo } from '@goodboy/types';

type ValueParams = {
  readonly first: unknown;
  readonly second: unknown;
};

const isSameItem = ({ first, second }: ValueParams): boolean => {
  if (Object.is(first, second)) {
    return true;
  }
  if (
    typeof first !== 'object' ||
    typeof second !== 'object' ||
    first === null ||
    second === null
  ) {
    return false;
  }
  const keys = Object.keys(first);
  return (
    keys.length === Object.keys(second).length &&
    keys.every((key) => Object.is(Reflect.get(first, key), Reflect.get(second, key)))
  );
};

const isSameValue = ({ first, second }: ValueParams): boolean => {
  if (Object.is(first, second)) {
    return true;
  }
  if (!Array.isArray(first) || !Array.isArray(second)) {
    return false;
  }
  return (
    first.length === second.length &&
    first.every((item: unknown, index) => isSameItem({ first: item, second: second[index] }))
  );
};

type Params = {
  readonly first: SessionStageInfo;
  readonly second: SessionStageInfo;
};

export const isSameStageInfo = ({ first, second }: Params): boolean => {
  const keys = Object.keys(first);
  return (
    keys.length === Object.keys(second).length &&
    keys.every((key) =>
      isSameValue({ first: Reflect.get(first, key), second: Reflect.get(second, key) }),
    )
  );
};
