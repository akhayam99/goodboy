import { SESSION_IMPORT_LIMITS } from './sessionImportLimits';
import type { ImportedRole, SessionLineMessage } from './types';

type PushParams = {
  readonly message: SessionLineMessage;
};

type SeenParams = {
  readonly role: ImportedRole;
  readonly source: SessionLineMessage['source'];
};

export type MessageWindow = {
  readonly push: (params: PushParams) => void;
  readonly messages: () => ReadonlyArray<SessionLineMessage>;
  readonly leftOut: () => number;
};

export const createMessageWindow = (): MessageWindow => {
  let kept: SessionLineMessage[] = [];
  let chars = 0;
  const evicted = { user: 0, assistant: 0 };
  const hasMain = { user: false, assistant: false };

  const isFallbackOfMain = ({ role, source }: SeenParams): boolean =>
    source === 'fallback' && hasMain[role];

  const dropFallback = ({ role }: Pick<SeenParams, 'role'>) => {
    kept = kept.filter((message) => message.role !== role || message.source !== 'fallback');
    chars = kept.reduce((total, message) => total + message.text.length, 0);
    evicted[role] = 0;
  };

  const evictOldest = () => {
    const firstUser = kept.findIndex((message) => message.role === 'user');
    const [gone] = kept.splice(firstUser === 0 ? 1 : 0, 1);
    if (gone !== undefined) {
      chars -= gone.text.length;
      evicted[gone.role] += 1;
    }
  };

  return {
    push: ({ message }) => {
      if (isFallbackOfMain({ role: message.role, source: message.source })) {
        return;
      }
      if (message.source === 'main' && !hasMain[message.role]) {
        hasMain[message.role] = true;
        dropFallback({ role: message.role });
      }
      kept.push(message);
      chars += message.text.length;
      while (
        kept.length > SESSION_IMPORT_LIMITS.messages + 1 ||
        (chars > SESSION_IMPORT_LIMITS.textChars && kept.length > 2)
      ) {
        evictOldest();
      }
    },
    messages: () => kept,
    leftOut: () => evicted.user + evicted.assistant,
  };
};
