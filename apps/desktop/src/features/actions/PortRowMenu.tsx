import { ObjectOverflowMenu } from './components/ObjectOverflowMenu';
import { portAnchorKey, portMenuLabel } from './portAnchorKey';
import { ROW_MENU_TOOLTIP } from './rowMenuTooltip';
import type { PortActionTarget } from './types';

type Props = {
  readonly target: PortActionTarget;
  readonly hasStop: boolean;
};

const STOP_ROWS: ReadonlyArray<string> = ['port.stop'];

const NO_ROWS: ReadonlyArray<string> = [];

export const PortRowMenu = ({ target, hasStop }: Props) => (
  <ObjectOverflowMenu
    label={portMenuLabel({ target })}
    tooltip={ROW_MENU_TOOLTIP}
    target={target}
    anchorKey={portAnchorKey({ target })}
    omit={hasStop ? STOP_ROWS : NO_ROWS}
    isVerbWhenLone
  />
);
