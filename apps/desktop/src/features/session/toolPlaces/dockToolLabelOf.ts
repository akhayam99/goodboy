import { terminalPanelNameOf } from '../../terminal/terminalPanelNameOf';
import { terminalPanelKeyFrom } from '../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { RAIL_TOOLS } from '../components/SessionTools/sessionTools';

type Params = {
  readonly key: string;
};

export const dockToolLabelOf = ({ key }: Params): string => {
  const panel = terminalPanelKeyFrom({ key });
  return panel === null
    ? (RAIL_TOOLS.find((tool) => tool.pane === key)?.label ?? key)
    : terminalPanelNameOf({ key: panel });
};
