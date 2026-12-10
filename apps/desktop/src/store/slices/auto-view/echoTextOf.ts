import { isUserPayload, storedUserOriginOf, storedUserTextOf } from '@goodboy/core/auto';

type Params = {
  readonly payload: unknown;
};

export const echoTextOf = ({ payload }: Params): string => {
  const userText = storedUserTextOf({ value: payload });
  if (userText !== null) {
    return userText;
  }
  const origin = storedUserOriginOf({ value: payload });
  const isTyped = origin === null || origin === 'operator';
  return isTyped && isUserPayload(payload) ? payload.text : '';
};
