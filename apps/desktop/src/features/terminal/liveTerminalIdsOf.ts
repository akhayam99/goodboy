import type { TerminalTab } from '../../shared/types/terminal';

type Params = {
  readonly tabs: Readonly<Record<string, ReadonlyArray<TerminalTab>>>;
};

export const liveTerminalIdsOf = ({ tabs }: Params): ReadonlySet<string> =>
  new Set(Object.values(tabs).flatMap((group) => group.map((tab) => tab.id)));
