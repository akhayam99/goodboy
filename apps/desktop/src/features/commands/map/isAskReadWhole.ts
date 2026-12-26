import { askTextOf } from '../../permissions/commandText/askTextOf';
import { bashNoteOf } from '../../permissions/commandText/bashNoteOf';
import { hasUnseenCharacters } from '../../permissions/commandText/hasUnseenCharacters';
import { isOutsideSandbox } from '../../permissions/commandText/isOutsideSandbox';
import { wholeOnPage } from '../../permissions/commandText/wholeOnPage';
import type { OpenPermissionAsk } from '../../permissions/openPermissionAsksOf';
import { askInputText } from './askInputText';

type Params = {
  readonly ask: OpenPermissionAsk;
};

export const isAskReadWhole = ({ ask }: Params): boolean => {
  const { toolUseId, toolName, input } = ask;
  const text = askTextOf({ toolName, input });
  if (text === null) {
    return true;
  }
  const isWholeWhenSaid =
    toolName === 'Bash' &&
    askInputText({ input }) === text &&
    bashNoteOf({ toolName, input }) === null &&
    !isOutsideSandbox({ toolName, input }) &&
    !hasUnseenCharacters({ text });
  return isWholeWhenSaid || wholeOnPage.has({ id: toolUseId, text });
};
