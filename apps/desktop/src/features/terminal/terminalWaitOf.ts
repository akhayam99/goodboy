import type { TerminalTab } from '../../shared/types/terminal';
import { lastLinesOf } from './lastLinesOf';
import type { TerminalFact } from './terminalFact';

type Params = {
  readonly tab: Pick<TerminalTab, 'status'>;
  readonly fact: TerminalFact | null;
};

export type TerminalWait = {
  readonly state: 'atPrompt' | 'running' | 'waiting' | 'secret' | 'ended' | 'unknown';
  readonly question: string | null;
};

const QUESTION_CHARS = 200;
const CONTROL = /[\u0000-\u001f\u007f]/g;
const PROMPT_END = /[?:>]$/;
const SHELL_ASK_END = /[?:]$/;
const ASKS = /\[y\/n\]|\(y\/n\)|\[yes\/no\]|\(yes\/no\)|press (?:an[y] key|enter|return)/i;
const SHELL_ASKS =
  /(?:\[y\/n\]|\(y\/n\)|\[yes\/no\]|\(yes\/no\)|press (?:an[y] key|enter|return)[^.]{0,40})[\s:?.]*$/i;
const SECRET = /pass(?:word|phrase|code)|token|secret|\bpin\b|\botp\b|api key|verification code/i;

export const terminalWaitOf = ({ tab, fact }: Params): TerminalWait => {
  if (tab.status === 'exited') {
    return { state: 'ended', question: null };
  }
  if (fact === null) {
    return { state: 'unknown', question: null };
  }
  const last = fact.text === null ? undefined : lastLinesOf({ text: fact.text, count: 1 })[0];
  const line = last === undefined ? null : last.replace(CONTROL, '').trim().slice(-QUESTION_CHARS);
  const isIdle = fact.isBusy === false && fact.isSecretInput === false;
  const isPrompt = line !== null && PROMPT_END.test(line);
  const isSecretAsked =
    line !== null && SECRET.test(line) && (isIdle ? SHELL_ASK_END : PROMPT_END).test(line);
  if (fact.isSecretInput === true || isSecretAsked) {
    return { state: 'secret', question: line };
  }
  if (isIdle) {
    return line !== null && SHELL_ASKS.test(line)
      ? { state: 'waiting', question: line }
      : { state: 'atPrompt', question: null };
  }
  if (fact.isBusy === null || fact.isSecretInput === null) {
    return { state: 'unknown', question: null };
  }
  if (line !== null && (isPrompt || ASKS.test(line))) {
    return { state: 'waiting', question: line };
  }
  return { state: 'running', question: null };
};
