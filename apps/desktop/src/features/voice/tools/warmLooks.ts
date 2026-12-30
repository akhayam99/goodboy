import type { HandleTable } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { loadRepoFacts } from '../../commands/answers/loadRepoFacts';
import { withinLimit } from '../../commands/answers/withinLimit';
import { dockTerminalsInState } from '../../terminal/dockTerminalsInState';
import { refreshTerminalFacts } from '../../terminal/refreshTerminalFacts';
import { PRIVATE_LOOKS } from './look/untrusted/PRIVATE_LOOKS';
import { warmNamedLook } from './warmNamedLook';
import type { RawArgs } from '../../commands/rawArgs';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { loadGuideIndex } from '../guide/loadGuideIndex';

type Params = {
  readonly looks: ReadonlyArray<{ readonly tool: string; readonly args?: RawArgs }>;
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly handles?: HandleTable<ResolvedValue>;
};

const TERMINAL_TOOLS: ReadonlyArray<string> = ['look.terminal', 'look.terminals'];
const PROJECTS_TOOL = 'look.projects';
const HOST_LIMIT_MS = 8000;
const TASKS_LIMIT_MS = 10_500;
const LIMITS_MS: ReadonlyMap<string, number> = new Map([
  ['look.mail', HOST_LIMIT_MS],
  ['look.task', HOST_LIMIT_MS],
  ['look.tasks', TASKS_LIMIT_MS],
  ...[...PRIVATE_LOOKS.keys()].map((tool): [string, number] => [tool, HOST_LIMIT_MS]),
]);
const GUIDE_TOOL = 'look.guide';
const PORTS_TOOL = 'look.ports';
const WORKFLOWS_TOOL = 'look.workflows';
const STORAGE_TOOL = 'look.storage';
const MAILS_TOOL = 'look.mails';
const STORAGE_FRESH_MS = 10 * 60_000;

export const warmLooks = async ({ looks, state, workspaceId, handles }: Params): Promise<void> => {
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
  if (workspaceId !== null && tools.includes(WORKFLOWS_TOOL)) {
    reads.push(withinLimit({ read: state.loadPhaseTemplates(workspaceId) }));
  }
  if (workspaceId !== null && tools.includes(MAILS_TOOL)) {
    reads.push(
      withinLimit({
        read: state.loadMailLook({ workspaceId, rowHash: null }),
        limitMs: HOST_LIMIT_MS,
      }),
    );
  }
  const checkedAt = state.storageStats?.checkedAt ?? 0;
  if (tools.includes(STORAGE_TOOL) && Date.now() - checkedAt > STORAGE_FRESH_MS) {
    reads.push(withinLimit({ read: state.loadStorage({ shouldMeasureAll: false }) }));
  }
  if (handles !== undefined) {
    for (const { tool, args = {} } of looks) {
      const read = warmNamedLook({ tool, args, state, workspaceId, handles, now: Date.now() });
      if (read !== null) {
        const limitMs = LIMITS_MS.get(tool);
        reads.push(withinLimit({ read, ...(limitMs !== undefined && { limitMs }) }));
      }
    }
  }
  await Promise.allSettled(reads);
};
