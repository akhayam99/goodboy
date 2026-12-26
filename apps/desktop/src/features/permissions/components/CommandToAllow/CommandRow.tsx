import { Chip } from '@goodboy/ui';
import type { DrawnLine } from '../../commandText/commandLine';

type Props = {
  readonly line: DrawnLine;
};

export const CommandRow = ({ line }: Props) => (
  <span data-command-row={line.isWrapped ? 'wrapped' : 'line'} className="flex min-w-0 gap-1">
    <span aria-hidden className="w-3 shrink-0 text-faint-foreground select-none">
      {line.isWrapped ? '↪' : ''}
    </span>
    <span
      dir="ltr"
      className="min-h-5 min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere [unicode-bidi:bidi-override]"
    >
      {line.parts.map((part, index) =>
        part.kind === 'text' ? (
          part.text
        ) : (
          <span key={index} data-command-mark={part.label} className="inline-block px-0.5">
            <Chip
              kind="id"
              tone={part.isWarning ? 'warning' : 'neutral'}
              bordered={false}
              label={part.label}
            />
          </span>
        ),
      )}
    </span>
  </span>
);
