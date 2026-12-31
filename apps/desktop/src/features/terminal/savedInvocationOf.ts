import { isWindows } from '../../shared/platform/isWindows';
import { shellQuote } from '../../shared/utils/shellQuote';
import { commandLinesOf } from '../scripts/commandLinesOf';
import { extractPreviewLine } from '../scripts/extractPreviewLine';
import { typedCommandOf } from './typedCommandOf';

type Params = {
  readonly body: string;
};

export const savedInvocationOf = ({ body }: Params): string => {
  const lines = commandLinesOf({ body });
  if (lines.length < 2) {
    return extractPreviewLine({ body });
  }
  if (isWindows()) {
    return typedCommandOf({ text: lines.join('\n') });
  }
  return typedCommandOf({ text: `bash -c ${shellQuote({ value: body.trim() })}` });
};
