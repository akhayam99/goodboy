import { useId, type ReactNode } from 'react';
import { ChevronRight } from '../icons';
import { cn } from '../cn';
import { ICON_SIZE } from '../iconSize';
import { Reveal } from './Reveal';
import { SelectableRow } from './SelectableRow';

export type FoldLineLook = 'page' | 'row';

export type FoldLineProps = {
  readonly glyph: ReactNode;
  readonly children: ReactNode;
  readonly look?: FoldLineLook;
  readonly actions?: ReactNode;
  readonly isOpen?: boolean;
  readonly onSelect?: () => void;
  readonly body?: ReactNode;
  readonly isBodyFlush?: boolean;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string | undefined>>;
};

const GLYPH_CLASSES = {
  page: 'w-7 shrink-0',
  row: 'w-4 shrink-0',
} as const satisfies Record<FoldLineLook, string>;

export const FoldLine = ({
  glyph,
  children,
  look = 'page',
  actions = null,
  isOpen = false,
  onSelect,
  body = null,
  isBodyFlush = false,
  dataAttributes,
}: FoldLineProps) => {
  const bodyId = useId();
  const hasBody = body !== null;
  const text = <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{children}</span>;
  return (
    <div {...dataAttributes} className="flex min-w-0 flex-col gap-1">
      <div className="flex min-h-7 min-w-0 items-start gap-tight py-1 text-ui text-muted-foreground">
        <span className={cn('flex h-[1lh] items-center justify-center', GLYPH_CLASSES[look])}>
          {glyph}
        </span>
        {onSelect === undefined ? (
          text
        ) : (
          <SelectableRow
            selected={false}
            {...(hasBody && { isExpanded: isOpen, ariaControls: bodyId })}
            onClick={onSelect}
            className="w-auto min-w-0 flex-1 items-start gap-tight hover:bg-transparent"
          >
            {text}
            {hasBody ? (
              <span className="flex h-[1lh] shrink-0 items-center text-faint-foreground">
                <ChevronRight
                  size={ICON_SIZE.row}
                  aria-hidden
                  className={cn('motion-safe:transition-transform', isOpen && 'rotate-90')}
                />
              </span>
            ) : null}
          </SelectableRow>
        )}
        {actions === null ? null : (
          <span className="flex h-[1lh] shrink-0 items-center gap-tight">{actions}</span>
        )}
      </div>
      {hasBody && onSelect !== undefined ? (
        <Reveal open={isOpen} id={bodyId} className="flex min-w-0 gap-tight">
          {isBodyFlush ? null : <span aria-hidden className={GLYPH_CLASSES[look]} />}
          <div className="min-w-0 flex-1 text-ui text-muted-foreground">{body}</div>
        </Reveal>
      ) : null}
    </div>
  );
};
