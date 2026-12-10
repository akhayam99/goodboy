import type { ReactNode } from 'react';
import { cn } from '../cn';

type Props = {
  readonly mark: ReactNode;
  readonly control: ReactNode;
  readonly isChecked: boolean;
};

export const RowMarkSwap = ({ mark, control, isChecked }: Props) => (
  <span className="relative flex size-5 shrink-0 items-center justify-center">
    <span
      className={cn(
        'flex group-focus-within/select-row:opacity-0 group-hover/select-row:opacity-0 group-data-[selecting=true]/select-list:opacity-0',
        isChecked && 'opacity-0',
      )}
    >
      {mark}
    </span>
    <span className="absolute inset-0 flex items-center justify-center">{control}</span>
  </span>
);
