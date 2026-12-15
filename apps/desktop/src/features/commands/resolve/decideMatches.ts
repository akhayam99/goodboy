import type { CommandRisk } from '../commandRisk';
import type { Ranked } from './rankEntries';

type Params = {
  readonly ranked: ReadonlyArray<Ranked>;
  readonly risk: CommandRisk;
};

export type Decision =
  | { readonly kind: 'one'; readonly ranked: Ranked }
  | { readonly kind: 'many'; readonly options: ReadonlyArray<Ranked> }
  | { readonly kind: 'none' };

const MARGIN = 0.15;
const EPSILON = 1e-9;
const BAND = 0.3;
const MAX_OPTIONS = 3;

export const decideMatches = ({ ranked, risk }: Params): Decision => {
  const top = ranked[0];
  if (top === undefined) {
    return { kind: 'none' };
  }
  const second = ranked[1];
  if (second === undefined) {
    return { kind: 'one', ranked: top };
  }
  const isRiskyAndShared = risk === 'confirm';
  if (!isRiskyAndShared && top.score - second.score >= MARGIN - EPSILON) {
    return { kind: 'one', ranked: top };
  }
  const options = ranked
    .filter((candidate) => isRiskyAndShared || candidate.score >= top.score - BAND)
    .slice(0, MAX_OPTIONS);
  return { kind: 'many', options };
};
