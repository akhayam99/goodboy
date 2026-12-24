import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { loadRepoFacts } from '../../commands/answers/loadRepoFacts';
import { withinLimit } from '../../commands/answers/withinLimit';
import { dockTerminalsInState } from '../../terminal/dockTerminalsInState';
import { refreshTerminalFacts } from '../../terminal/refreshTerminalFacts';
import { loadGuideIndex } from '../guide/loadGuideIndex';

type Params = {
  readonly looks: ReadonlyArray<{ readonly tool: string }>;
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

const TERMINAL_TOOLS: ReadonlyArray<string> = ['look.terminal', 'look.terminals'];
const PROJECTS_TOOL = 'look.projects';
const GUIDE_TOOL = 'look.guide';
const PORTS_TOOL = 'look.ports';

export const warmLooks = async ({ looks, state, workspaceId }: Params): Promise<void> => {
  const tools = looks.map((look) => look.tool);
  const reads: Promise<unknown>[] = [];
  if (tools.includes(GUIDE_TOOL)) {
    reads.push(loadGuideIndex());
  }
  if (workspaceId !== null && tools.some((tool) => TERMINAL_TOOLS.includes(tool))) {
    reads.push(
      refreshTerminalFacts({
        terminalIds: dockTerminalsInState({ state, workspaceId }).map((item) => item.tab.id),
      }),
    );
  }
  if (workspaceId !== null && tools.includes(PROJECTS_TOOL)) {
    reads.push(loadRepoFacts({ state, workspaceId }));
  }
  if (tools.includes(PORTS_TOOL)) {
    reads.push(withinLimit({ read: state.refreshMonitorSnapshot() }));
  }
  await Promise.allSettled(reads);
};
