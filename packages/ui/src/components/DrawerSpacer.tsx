import { cn } from '../cn';
import { drawerAsideWidthOf } from '../drawerGeometry';

type Props = {
  readonly railWidth: number;
  readonly className?: string;
};

export const DrawerSpacer = ({ railWidth, className }: Props) => (
  <div
    aria-hidden
    data-drawer-spacer=""
    style={{ width: drawerAsideWidthOf({ width: 0, mode: 'closed', railWidth }) }}
    className={cn('shrink-0', className)}
  />
);
