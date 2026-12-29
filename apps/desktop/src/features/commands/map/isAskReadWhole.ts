import { askReader } from '../../../shared/platform/askReader';
import { askTextOf } from '../../permissions/commandText/askTextOf';
import { commandNoteOf } from '../../permissions/commandText/commandNoteOf';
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
    askReader().commandToolOf({ toolName }) !== null &&
    askInputText({ input }) === text &&
    commandNoteOf({ toolName, input }) === null &&
    !isOutsideSandbox({ toolName, input }) &&
    !hasUnseenCharacters({ text });
  return isWholeWhenSaid || wholeOnPage.has({ id: toolUseId, text });
};
