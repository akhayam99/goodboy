import type { TerminalTab } from '../../../shared/types/terminal';

type Params = {
  readonly tabs: readonly TerminalTab[];
  readonly saved: number | undefined;
};

const highestOrdinal = ({ tabs }: Pick<Params, 'tabs'>): number => {
  let max = 0;
  for (const tab of tabs) {
    const trailing = Number.parseInt(tab.id.slice(tab.id.lastIndexOf('t') + 1), 10);
    const ordinal = Number.isNaN(trailing) ? 1 : trailing;
    if (ordinal > max) {
      max = ordinal;
    }
  }
  return max;
};

export const nextTerminalOrdinal = ({ tabs, saved }: Params): number =>
  Math.max(highestOrdinal({ tabs }) + 1, (saved ?? 0) + 1);
