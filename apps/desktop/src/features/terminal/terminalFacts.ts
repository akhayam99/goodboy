import type { TerminalFact } from './terminalFact';

type IdParams = {
  readonly terminalId: string;
};

type ReplaceParams = {
  readonly facts: ReadonlyArray<TerminalFact>;
};

const known = new Map<string, TerminalFact>();

export const terminalFacts = {
  of: ({ terminalId }: IdParams): TerminalFact | null => known.get(terminalId) ?? null,
  replace: ({ facts }: ReplaceParams): void => {
    known.clear();
    for (const fact of facts) {
      known.set(fact.terminalId, fact);
    }
  },
  clear: (): void => {
    known.clear();
  },
};
