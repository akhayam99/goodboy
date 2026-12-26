import { Chip, cn } from '@goodboy/ui';
import type { DrawnLine } from '../../commandText/commandLine';

type Props = {
  readonly line: DrawnLine;
};

const SIGN = { same: '', add: '+', del: '-' } as const satisfies Record<
  NonNullable<DrawnLine['change']>,
  string
>;

const FILL = {
  same: '',
  add: 'bg-diff-add-line',
  del: 'bg-diff-remove-line',
} as const satisfies Record<NonNullable<DrawnLine['change']>, string>;

export const CommandRow = ({ line }: Props) => (
  <span
    data-command-row={line.isWrapped ? 'wrapped' : 'line'}
    data-change={line.change}
    className={cn('flex min-w-0 gap-1', line.change !== undefined && FILL[line.change])}
  >
    <span aria-hidden className="w-3 shrink-0 text-center text-faint-foreground select-none">
      {line.isWrapped ? '↪' : line.change === undefined ? '' : SIGN[line.change]}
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
