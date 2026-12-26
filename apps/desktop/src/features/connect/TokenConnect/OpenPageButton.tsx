import { Button, ICON_SIZE } from '@goodboy/ui';
import { SquareArrowOutUpRight } from '@goodboy/ui/icons';

type Props = {
  readonly label: string;
  readonly isAgain?: boolean;
  readonly onOpen: () => void;
};

export const OpenPageButton = ({ label, isAgain = false, onOpen }: Props) => (
  <Button size={isAgain ? 'xs' : 'sm'} variant={isAgain ? 'quiet' : 'primary'} onClick={onOpen}>
    {label}
    {isAgain ? null : <SquareArrowOutUpRight size={ICON_SIZE.row} aria-hidden />}
  </Button>
);
