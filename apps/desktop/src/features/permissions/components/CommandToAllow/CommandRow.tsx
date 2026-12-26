import { Chip, cn } from '@goodboy/ui';
import type { DrawnLine } from '../../commandText/commandLine';

type Props = {
  readonly line: DrawnLine;
};

const SIGN = { same: '', add: '+', del: '-', note: '' } as const satisfies Record<
  NonNullable<DrawnLine['change']>,
  string
>;

const FILL = {
  same: '',
  add: 'bg-diff-add-line',
  del: 'bg-diff-remove-line',
  note: 'font-sans text-meta text-muted-foreground',
} as const satisfies Record<NonNullable<DrawnLine['change']>, string>;

const SAID = { same: null, add: 'Added: ', del: 'Removed: ', note: null } as const satisfies Record<
  NonNullable<DrawnLine['change']>,
  string | null
>;

export const CommandRow = ({ line }: Props) => {
  const said = line.change === undefined || line.isWrapped ? null : SAID[line.change];
  return (
    <span
      data-command-row={line.isWrapped ? 'wrapped' : 'line'}
      data-change={line.change}
      className={cn('flex min-w-0 gap-1', line.change !== undefined && FILL[line.change])}
    >
      <span aria-hidden className="w-3 shrink-0 text-center text-faint-foreground select-none">
        {line.isWrapped ? '↪' : line.change === undefined ? '' : SIGN[line.change]}
      </span>
      {said === null ? null : <span className="sr-only select-none">{said}</span>}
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
};
