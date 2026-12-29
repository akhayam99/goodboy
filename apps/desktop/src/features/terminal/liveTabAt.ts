import type { TerminalTab } from '../../shared/types/terminal';
import { isSamePlace } from '../../shared/utils/nativePath/isSamePlace';

type Params = {
  readonly tabs: ReadonlyArray<TerminalTab>;
  readonly cwd: string | null;
};

type FolderParams = {
  readonly path: string | null;
  readonly other: string | null;
};

const isSameFolder = ({ path, other }: FolderParams): boolean =>
  path === null || other === null ? path === other : isSamePlace({ path, other });

export const liveTabAt = ({ tabs, cwd }: Params): TerminalTab | undefined =>
  tabs.find(
    (tab) =>
      isSameFolder({ path: tab.cwd, other: cwd }) &&
      tab.status !== 'exited' &&
      tab.openError === undefined,
  );
