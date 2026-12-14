type Params = {
  readonly payloads: ReadonlyArray<unknown>;
  readonly action: string;
  readonly code: string;
  readonly text: string;
};

type FieldParams = {
  readonly payload: unknown;
  readonly key: string;
};

const refusalFieldOf = ({ payload, key }: FieldParams): unknown =>
  typeof payload === 'object' && payload !== null ? Reflect.get(payload, key) : undefined;

export const noteRepeatedRefusal = ({ payloads, action, code, text }: Params): string => {
  const last = payloads.at(-1);
  const isRepeat =
    refusalFieldOf({ payload: last, key: 'action' }) === action &&
    refusalFieldOf({ payload: last, key: 'code' }) === code;
  return isRepeat
    ? `${text}\nThis is the same refusal as the last one. Do not send that block again or a near copy of it. End this turn with a question to the user in this chat: say what could not be done, why, and the way forward you see.`
    : text;
};
