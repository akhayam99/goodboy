import type { SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../shared/types/terminal';
import type { AppStore } from '../../store/store';
import { sessionTerminalOwner, terminalOwnerKey } from '../../store/slices/terminal/terminalOwner';
import { liveTabAt } from './liveTabAt';

type Params = {
  readonly state: Pick<AppStore, 'addTerminalTab' | 'terminalTabs' | 'rememberTerminalScope'>;
  readonly sessionId: SessionId;
  readonly cwd: string;
};

export const terminalTabAt = ({ state, sessionId, cwd }: Params): TerminalTabId => {
  const owner = sessionTerminalOwner({ sessionId });
  const reusable = liveTabAt({ tabs: state.terminalTabs[terminalOwnerKey({ owner })] ?? [], cwd });
  const terminalId = reusable?.id ?? state.addTerminalTab({ owner, cwd });
  state.rememberTerminalScope({ sessionId, cwd });
  return terminalId;
};
