import { cn, Tooltip } from '@goodboy/ui';
import { MiddleText } from '../../../../shared/components/MiddleText';

type Props = {
  readonly name: string;
  readonly isQuiet: boolean;
};

const BRANCH_TAIL = /.{1,14}$/;

export const BranchName = ({ name, isQuiet }: Props) => (
  <Tooltip content={name}>
    <span
      data-branch-name=""
      className={cn(
        'flex min-w-0 text-code',
        isQuiet ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      <MiddleText value={name} tail={BRANCH_TAIL} />
    </span>
  </Tooltip>
);
