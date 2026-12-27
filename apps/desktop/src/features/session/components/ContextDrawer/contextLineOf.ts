import { formatInteger } from '../../../../shared/utils/formatInteger';
import type { ContextUpdatePhase } from './contextUpdateCopy';
import { EVERYTHING, type ContextReader } from './contextReadersOf';

type Params = {
  readonly reader: ContextReader;
  readonly tokens: number;
  readonly phase: ContextUpdatePhase;
  readonly age: string | null;
};

const shownStepOf = ({ tokens }: Pick<Params, 'tokens'>): number => (tokens < 1_000 ? 10 : 100);

const roundedTokens = ({ tokens }: Pick<Params, 'tokens'>): string =>
  formatInteger(
    tokens < 10 ? tokens : Math.round(tokens / shownStepOf({ tokens })) * shownStepOf({ tokens }),
  );

const updateLineOf = ({ phase, age }: Pick<Params, 'phase' | 'age'>): string => {
  if (phase === 'failed') {
    return age === null
      ? "The last update didn't work."
      : `The last update didn't work, agents keep the page from ${age}.`;
  }
  if (phase === 'running') {
    return 'Updating…';
  }
  return age === null ? 'It fills after the first answer.' : `Updated ${age}.`;
};

export const contextLineOf = ({ reader, tokens, phase, age }: Params): string => {
  const update = updateLineOf({ phase, age });
  if (reader.key === EVERYTHING.key) {
    return `Agents read this page with every message. ${update}`;
  }
  return [
    `${reader.gets} this with every message, about ${roundedTokens({ tokens })} tokens.`,
    reader.also,
    phase === 'failed' ? update : null,
  ]
    .filter((part) => part !== null)
    .join(' ');
};
