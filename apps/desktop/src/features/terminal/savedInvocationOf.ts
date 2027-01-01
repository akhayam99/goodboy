import { isWindows } from '../../shared/platform/isWindows';
import { shellQuote } from '../../shared/utils/shellQuote';
import { commandLinesOf } from '../scripts/commandLinesOf';
import { extractPreviewLine } from '../scripts/extractPreviewLine';
import { isCommandLine } from '../scripts/isCommandLine';
import { typedCommandOf } from './typedCommandOf';

type Params = {
  readonly body: string;
};

export const savedInvocationOf = ({ body }: Params): string => {
  if (commandLinesOf({ body }).length < 2) {
    return extractPreviewLine({ body });
  }
  if (isWindows()) {
    const lines = body.split(/\r?\n/);
    const first = lines.findIndex((line) => isCommandLine({ line }));
    return typedCommandOf({ text: lines.slice(first).join('\n') });
  }
  return typedCommandOf({ text: `bash -c ${shellQuote({ value: body.trim() })}` });
};
