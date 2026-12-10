import { ObjectOverflowMenu } from './components/ObjectOverflowMenu';
import { portAnchorKey, portMenuLabel } from './portAnchorKey';
import { ROW_MENU_TOOLTIP } from './rowMenuTooltip';
import type { PortActionTarget } from './types';

type Props = {
  readonly target: PortActionTarget;
};

const GROUP_ROWS: ReadonlyArray<string> = ['port.stopAll', 'port.reveal', 'port.goToSession'];

export const PortGroupMenu = ({ target }: Props) => (
  <ObjectOverflowMenu
    label={portMenuLabel({ target })}
    tooltip={ROW_MENU_TOOLTIP}
    target={target}
    anchorKey={portAnchorKey({ target })}
    onlyOf={() => GROUP_ROWS}
  />
);
