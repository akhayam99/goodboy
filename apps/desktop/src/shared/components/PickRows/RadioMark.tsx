import { cn } from '@goodboy/ui';

type Props = {
  readonly isMarked: boolean;
};

export const RadioMark = ({ isMarked }: Props) => (
  <span
    className={cn(
      'size-4 rounded-full ring-inset',
      isMarked ? 'ring-[5px] ring-primary' : 'ring-1 ring-border',
    )}
  />
);
