import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { dockTerminalsInState } from '../../terminal/dockTerminalsInState';
import { refreshTerminalFacts } from '../../terminal/refreshTerminalFacts';

type Params = {
  readonly looks: ReadonlyArray<{ readonly tool: string }>;
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

const TERMINAL_TOOLS: ReadonlyArray<string> = ['look.terminal', 'look.terminals'];
const PROJECTS_TOOL = 'look.projects';
const PROJECTS_MAX_AGE_MS = 60_000;
const PROJECTS_LIMIT_MS = 3000;

export const warmLooks = async ({ looks, state, workspaceId }: Params): Promise<void> => {
  if (workspaceId === null) {
    return;
  }
  const tools = looks.map((look) => look.tool);
  const reads: Promise<unknown>[] = [];
  if (tools.some((tool) => TERMINAL_TOOLS.includes(tool))) {
    reads.push(
      refreshTerminalFacts({
        terminalIds: dockTerminalsInState({ state, workspaceId }).map((item) => item.tab.id),
      }),
    );
  }
  const checkedAt = state.repoCheckedAt[workspaceId];
  const isStale = checkedAt === undefined || Date.now() - checkedAt > PROJECTS_MAX_AGE_MS;
  if (tools.includes(PROJECTS_TOOL) && isStale) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, PROJECTS_LIMIT_MS);
    });
    reads.push(
      Promise.race([
        state.checkRepoDivergence({ workspaceId, maxAgeMs: PROJECTS_MAX_AGE_MS }),
        limit,
      ]).finally(() => {
        if (timer !== null) {
          clearTimeout(timer);
        }
      }),
    );
  }
  await Promise.allSettled(reads);
};
