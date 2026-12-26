import type { KeyboardEventHandler, ReactNode } from 'react';
import { SelectableRow } from '@goodboy/ui';

type Props = {
  readonly icon: ReactNode;
  readonly title: string;
  readonly detail: string;
  readonly end?: ReactNode;
  readonly isMarked?: boolean;
  readonly isDisabled?: boolean;
  readonly tabIndex?: number;
  readonly demoAnchor?: string;
  readonly onPick: () => void;
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
};

const ROW_CLASS =
  'relative isolate min-h-12 min-w-0 items-center gap-tight py-1 text-ui before:absolute before:-inset-x-3 before:inset-y-0 before:-z-10 before:rounded-lg hover:bg-transparent hover:before:bg-hover data-[marked=true]:before:bg-selected';

export const PickRow = ({
  icon,
  title,
  detail,
  end = null,
  isMarked,
  isDisabled = false,
  tabIndex,
  demoAnchor,
  onPick,
  onKeyDown,
}: Props) => (
  <SelectableRow
    selected={false}
    {...(isMarked !== undefined && { role: 'radio' as const, isChecked: isMarked })}
    dataAttributes={{
      'data-pick-row': '',
      'data-marked': isMarked === true,
      'data-demo-anchor': demoAnchor,
    }}
    isDisabled={isDisabled}
    {...(tabIndex !== undefined && { tabIndex })}
    onClick={onPick}
    {...(onKeyDown !== undefined && { onKeyDown })}
    className={ROW_CLASS}
  >
    <span aria-hidden className="flex w-5 shrink-0 items-center justify-center">
      {icon}
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-ui text-foreground">{title}</span>
      <span className="truncate text-meta text-muted-foreground">{detail}</span>
    </span>
    {end === null ? null : (
      <span className="shrink-0 text-meta whitespace-nowrap text-faint-foreground">{end}</span>
    )}
  </SelectableRow>
);
