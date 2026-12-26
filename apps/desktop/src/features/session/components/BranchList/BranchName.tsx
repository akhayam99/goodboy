import { cn, Tooltip } from '@goodboy/ui';
import { splitMiddleOf } from '../../central/board/splitMiddleOf';

type Props = {
  readonly name: string;
  readonly isQuiet: boolean;
};

export const BranchName = ({ name, isQuiet }: Props) => {
  const { head, tail } = splitMiddleOf({ text: name });
  const tone = isQuiet ? 'text-muted-foreground' : 'text-foreground';
  if (tail === '') {
    return <span className={cn('min-w-0 truncate text-code', tone)}>{name}</span>;
  }
  return (
    <Tooltip content={name}>
      <span data-branch-middle="" className={cn('flex min-w-0 text-code', tone)}>
        <span className="min-w-0 truncate">{head}</span>
        <span className="shrink-0">{tail}</span>
      </span>
    </Tooltip>
  );
};
