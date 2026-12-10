import { CHAT_PROVIDER_REFUSAL } from './chatProviderRefusal';
import { CURSOR_CHAT_REFUSALS } from './cursorChatRefusals';

type Params = {
  readonly error: unknown;
};

export const chatStartError = ({ error }: Params): unknown => {
  if (typeof error !== 'object' || error === null || !('kind' in error)) {
    return error;
  }
  if (error.kind === 'not_read_only') {
    return new Error(CHAT_PROVIDER_REFUSAL);
  }
  const refusal = CURSOR_CHAT_REFUSALS.get(error.kind);
  return refusal === undefined ? error : new Error(refusal);
};
