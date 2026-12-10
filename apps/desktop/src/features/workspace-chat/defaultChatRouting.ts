import type { HiddenModels } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { ChatRouting } from '../conversation/chatRouting';
import { defaultChatModel } from '../conversation/defaultChatModel';

type Params = {
  readonly connected: ReadonlyArray<ProviderId>;
  readonly saved: ChatRouting | null;
  readonly workspaceDefaultProvider?: ProviderId | null;
  readonly hidden?: HiddenModels | null;
  readonly atLimit?: ReadonlyArray<ProviderId>;
};

export const defaultChatRouting = ({
  connected,
  saved,
  workspaceDefaultProvider = null,
  hidden = null,
  atLimit = [],
}: Params): ChatRouting => {
  if (saved !== null && connected.includes(saved.provider)) {
    return saved;
  }
  return {
    ...defaultChatModel({ connected, workspaceDefaultProvider, hidden, atLimit }),
    effort: null,
  };
};
