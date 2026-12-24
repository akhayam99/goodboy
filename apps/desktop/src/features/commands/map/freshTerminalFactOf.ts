import { readTerminalFacts } from '../../terminal/readTerminalFacts';
import type { TerminalFact } from '../../terminal/terminalFact';

type Params = {
  readonly terminalId: string;
};

export const freshTerminalFactOf = async ({ terminalId }: Params): Promise<TerminalFact | null> => {
  const facts = await readTerminalFacts({ terminalIds: [terminalId] });
  return facts.find((fact) => fact.terminalId === terminalId) ?? null;
};
