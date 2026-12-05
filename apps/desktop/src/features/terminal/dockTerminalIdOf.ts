import type { TerminalTabId } from '../../shared/types/terminal';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';

type Params = {
  readonly state: Parameters<typeof selectGridTool>[0]['state'];
};

export const dockTerminalIdOf = ({ state }: Params): TerminalTabId | null => {
  const panel = selectGridTool({ state, kind: 'terminal' });
  return panel !== null && panel.kind === 'terminal' ? panel.payload.terminalId : null;
};
