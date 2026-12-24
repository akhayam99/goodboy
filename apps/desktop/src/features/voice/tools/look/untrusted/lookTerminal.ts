import type { WorkspaceId } from '@goodboy/types';
import { readTerminalTail } from '../../../../../shared/components/GenericTerminalPanel/terminalText';
import { findTerminalTab } from '../../../../../store/slices/terminal/terminalWorktree';
import type { AppStore } from '../../../../../store/store';
import { frontTerminalOf } from '../../../../terminal/frontTerminalOf';
import { terminalFacts } from '../../../../terminal/terminalFacts';
import { terminalWaitOf, type TerminalWait } from '../../../../terminal/terminalWaitOf';
import { notAvailableOf } from './notAvailableOf';
import { tailReadOf } from './tailReadOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: AppStore;
  readonly terminalId: string | null;
  readonly workspaceId: WorkspaceId | null;
};

type TerminalRead = UntrustedRead & {
  readonly shell?: TerminalWait['state'];
  readonly question?: string | null;
};

const SOURCE = 'terminal';

const STATE_WORDS: Readonly<Record<TerminalWait['state'], string>> = {
  atPrompt: ', the shell is at its prompt',
  running: ', a program is running',
  waiting: ', a program waits for an answer',
  secret: ', a program asks for a secret',
  ended: ', it has ended',
  unknown: '',
};

export const lookTerminal = ({ state, terminalId, workspaceId }: Params): TerminalRead => {
  const tab =
    terminalId === null
      ? (frontTerminalOf({ state, workspaceId })?.tab ?? null)
      : findTerminalTab({ state, tabId: terminalId });
  if (tab === null) {
    return notAvailableOf({
      source: SOURCE,
      reason: terminalId === null ? 'No terminal tab is open.' : 'That terminal tab is closed.',
    });
  }
  const fact = terminalFacts.of({ terminalId: tab.id });
  const scrollback = readTerminalTail({ terminalId: tab.id }) ?? fact?.text ?? null;
  if (scrollback === null) {
    return notAvailableOf({ source: SOURCE, reason: 'That terminal has no output to read yet.' });
  }
  const tail = tailReadOf({ text: scrollback, lineCount: UNTRUSTED_CAPS.terminalLines });
  const wait = terminalWaitOf({ tab, fact });
  return {
    text: tail.text,
    source: SOURCE,
    isTruncated: tail.isTruncated,
    concluded: `Terminal: last ${tail.lineCount} lines${STATE_WORDS[wait.state]}`,
    shell: wait.state,
    question: wait.question,
  };
};
