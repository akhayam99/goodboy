import { createLatestOnly } from '../../store/runtime/state-writes/latestOnly';
import { readTerminalFacts } from './readTerminalFacts';
import type { TerminalFact } from './terminalFact';
import { terminalFacts } from './terminalFacts';

type Params = {
  readonly terminalIds: ReadonlyArray<string>;
};

const LATEST = createLatestOnly();
const KEY = 'terminal-facts';
const LIMIT_MS = 1500;
const NO_FACTS: ReadonlyArray<TerminalFact> = [];

export const refreshTerminalFacts = async ({ terminalIds }: Params): Promise<void> => {
  const claim = LATEST.claim({ key: KEY });
  let timer: ReturnType<typeof setTimeout> | null = null;
  const limit = new Promise<ReadonlyArray<TerminalFact>>((resolve) => {
    timer = setTimeout(() => resolve(NO_FACTS), LIMIT_MS);
  });
  const facts = await Promise.race([
    readTerminalFacts({ terminalIds }).catch(() => NO_FACTS),
    limit,
  ]);
  if (timer !== null) {
    clearTimeout(timer);
  }
  if (!claim.isCurrent()) {
    return;
  }
  terminalFacts.replace({ facts });
};
