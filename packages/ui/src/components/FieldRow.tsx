import {
  cloneElement,
  isValidElement,
  useId,
  type ElementType,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { cn } from '../cn';
import { Checkbox } from './Checkbox';
import { Input } from './Input';
import { Listbox } from './Listbox';
import { Textarea } from './Textarea';

const LABELABLE_TAGS = new Set(['input', 'textarea']);
const LABELABLE_COMPONENTS = new Set<ElementType>([Input, Listbox, Textarea, Checkbox]);

const isLabelableControl = (child: ReactNode): child is ReactElement<{ id?: string }> => {
  if (!isValidElement(child)) {
    return false;
  }
  const { type } = child;
  if (typeof type === 'string') {
    return LABELABLE_TAGS.has(type);
  }
  return LABELABLE_COMPONENTS.has(type as ElementType);
};

export type FieldRowProps = {
  readonly label: string;
  readonly help?: ReactNode;
  readonly marker?: ReactNode;
  readonly menu?: ReactNode;
  readonly children: ReactNode;
  readonly layout?: 'horizontal' | 'stacked';
  readonly className?: string;
  readonly ref?: Ref<HTMLDivElement>;
  readonly anchor?: string;
  readonly isHighlighted?: boolean;
};

const ROW =
  'w-full max-w-[var(--form)] py-2 first:pt-0 last:pb-0 [[data-band]>&]:py-1 [[data-band]>&]:first:pt-0 [[data-band]>&]:last:pb-0';
const HIGHLIGHT = 'rounded-sm transition-colors duration-500';
const TRAILING_CELL = 'flex w-8 shrink-0 items-center justify-center';

export const FieldRow = ({
  label,
  help,
  marker,
  menu,
  children,
  layout = 'horizontal',
  className,
  ref,
  anchor,
  isHighlighted = false,
}: FieldRowProps) => {
  const controlId = useId();
  const labelable = isLabelableControl(children);
  const associate = labelable && children.props.id === undefined;
  const hasHelp = help != null && help !== false && help !== '';

  const labelText = associate ? (
    <label htmlFor={controlId} className="text-ui text-foreground">
      {label}
    </label>
  ) : (
    <span className="text-ui text-foreground">{label}</span>
  );

  const labelBlock = (
    <div
      className={cn(
        'flex min-w-40 shrink flex-col gap-0.5',
        layout === 'horizontal' && 'sm:flex-1 sm:basis-40',
      )}
    >
      {marker == null ? (
        labelText
      ) : (
        <span className="flex h-5 min-w-0 items-center gap-tight">
          {labelText}
          {marker}
        </span>
      )}
      {hasHelp ? <p className="text-meta text-muted-foreground">{help}</p> : null}
    </div>
  );

  const associated = associate ? cloneElement(children, { id: controlId }) : children;
  const trailing = <div className={menu == null ? 'hidden' : TRAILING_CELL}>{menu}</div>;

  if (layout === 'stacked') {
    return (
      <div
        ref={ref}
        data-anchor={anchor}
        data-highlighted={isHighlighted ? '' : undefined}
        className={cn(
          ROW,
          'flex flex-col gap-tight',
          anchor !== undefined && HIGHLIGHT,
          isHighlighted && 'bg-selected',
          className,
        )}
      >
        {menu == null ? (
          labelBlock
        ) : (
          <div className="flex items-start justify-between gap-default">
            {labelBlock}
            {trailing}
          </div>
        )}
        <div className={menu == null ? undefined : 'pr-8'}>{associated}</div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      data-anchor={anchor}
      data-highlighted={isHighlighted ? '' : undefined}
      className={cn(
        ROW,
        'flex min-h-9 flex-col gap-tight sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-default',
        anchor !== undefined && HIGHLIGHT,
        isHighlighted && 'bg-selected',
        className,
      )}
    >
      {labelBlock}
      <div className="flex shrink-0 items-center gap-tight">
        {associated}
        {trailing}
      </div>
    </div>
  );
};
