import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import type { AppStore } from '../../../store/store';
import type { TerminalFact } from '../../terminal/terminalFact';
import { terminalFacts } from '../../terminal/terminalFacts';
import { terminalWaitOf, type TerminalWait } from '../../terminal/terminalWaitOf';
import { terminalTabOf } from './terminalTabOf';

type Params = {
  readonly state: AppStore;
  readonly tabId: TerminalTabId;
  readonly fact?: TerminalFact | null;
};

export type TerminalInputTarget =
  | {
      readonly isReady: true;
      readonly tab: TerminalTab;
      readonly label: string;
      readonly wait: TerminalWait;
    }
  | { readonly isReady: false; readonly reason: string };

export const terminalInputTargetOf = ({ state, tabId, fact }: Params): TerminalInputTarget => {
  const found = terminalTabOf({ state, tabId });
  if (found === null) {
    return { isReady: false, reason: 'That terminal tab is closed.' };
  }
  const wait = terminalWaitOf({
    tab: found.tab,
    fact: fact === undefined ? terminalFacts.of({ terminalId: tabId }) : fact,
  });
  if (wait.state === 'ended') {
    return { isReady: false, reason: `The terminal tab ${found.label} has ended.` };
  }
  if (wait.state === 'secret') {
    return {
      isReady: false,
      reason: `The terminal tab ${found.label} asks for a password or a secret. Those are never typed for you: type it yourself.`,
    };
  }
  return { isReady: true, tab: found.tab, label: found.label, wait };
};
