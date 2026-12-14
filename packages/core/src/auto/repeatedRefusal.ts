import { isRefusalPayload, type RefusalPayload } from './outboxPayload';
import { isAutoMountedCode } from './refusals';

export const AUTO_REPEATED_REFUSAL_TEXT =
  'This is the same refusal as the last one. Do not send that block again or a near copy of it. End this turn with a question to the user in this chat: say what could not be done, why, and the way forward you see.';

type RepeatParams = {
  readonly payloads: ReadonlyArray<unknown>;
  readonly action: string;
  readonly code: string;
};

type NoteParams = {
  readonly text: string;
};

export const isRepeatedRefusal = ({ payloads, action, code }: RepeatParams): boolean => {
  if (isAutoMountedCode({ code })) {
    return false;
  }
  const previous: RefusalPayload | undefined = payloads.filter(isRefusalPayload).at(-1);
  return previous !== undefined && previous.action === action && previous.code === code;
};

export const withRepeatedRefusalNote = ({ text }: NoteParams): string =>
  `${text}\n${AUTO_REPEATED_REFUSAL_TEXT}`;
