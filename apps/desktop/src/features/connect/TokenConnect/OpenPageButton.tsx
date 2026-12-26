import { Button, ICON_SIZE } from '@goodboy/ui';
import { SquareArrowOutUpRight } from '@goodboy/ui/icons';

type Props = {
  readonly label: string;
  readonly isAgain?: boolean;
  readonly canOpen?: boolean;
  readonly onOpen: () => void;
};

export const OpenPageButton = ({ label, isAgain = false, canOpen = true, onOpen }: Props) => (
  <Button
    size={isAgain ? 'xs' : 'sm'}
    variant={isAgain ? 'quiet' : 'primary'}
    disabled={!canOpen}
    onClick={onOpen}
  >
    {label}
    {isAgain ? null : <SquareArrowOutUpRight size={ICON_SIZE.row} aria-hidden />}
  </Button>
);
