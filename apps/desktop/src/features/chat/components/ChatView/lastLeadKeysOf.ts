import type { ConversationRow } from '../../utils/conversationRows';
import { leadWindowsOf } from './leadWindowsOf';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
};

export const lastLeadKeysOf = ({ rows }: Params): ReadonlyArray<string> =>
  leadWindowsOf({ rows }).flatMap((window) => {
    const last = window.texts[window.texts.length - 1];
    return last === undefined ? [] : [last.key];
  });
