import { ArrowLeft } from '../icons';
import { Button } from './Button';
import { ICON_SIZE } from '../iconSize';
import type { DrawerBack } from './DrawerFrame';

type Props = {
  readonly back: DrawerBack;
};

export const DrawerBackLink = ({ back }: Props) => (
  <div data-drawer-back="" className="flex min-w-0 shrink-0 px-2 pt-2">
    <Button variant="quiet" size="xs" className="min-w-0 max-w-full" onClick={back.onBack}>
      <ArrowLeft size={ICON_SIZE.row} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">{back.label}</span>
    </Button>
  </div>
);
