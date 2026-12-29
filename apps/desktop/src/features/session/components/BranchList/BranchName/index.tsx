import { useState, type MouseEvent } from 'react';
import { cn, Tooltip } from '@goodboy/ui';
import { MiddleText } from '../../../../../shared/components/MiddleText';

type Props = {
  readonly name: string;
  readonly isQuiet: boolean;
};

const BRANCH_TAIL = /.{1,14}$/u;

export const BranchName = ({ name, isQuiet }: Props) => {
  const [isCut, setIsCut] = useState(false);
  const measure = ({ currentTarget }: MouseEvent<HTMLSpanElement>): void => {
    const head = currentTarget.querySelector('[data-middle-head]');
    setIsCut(head !== null && head.scrollWidth > head.clientWidth);
  };
  return (
    <Tooltip content={isCut ? name : undefined}>
      <span
        data-branch-name=""
        onMouseEnter={measure}
        className={cn(
          'flex min-w-0 text-code',
          isQuiet ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        <MiddleText value={name} tail={BRANCH_TAIL} />
      </span>
    </Tooltip>
  );
};
