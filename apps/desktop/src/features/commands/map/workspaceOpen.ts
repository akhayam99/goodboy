import type { WorkspaceId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type WorkspaceArgs = {
  readonly workspace: WorkspaceId;
};

const GONE = "That workspace isn't available.";

export const WORKSPACE_OPEN: AnyVoiceCommand = commandFromStoreWrite<WorkspaceArgs>({
  command: {
    id: 'workspace.open',
    area: 'navigation',
    page: 'anywhere',
    args: { workspace: { kind: 'workspace' } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['passa al workspace Northwind', 'apri il workspace Acme'],
      en: ['switch to the Northwind workspace', 'open the Acme workspace'],
    },
    pre: ({ args, state }) => {
      if (!state.workspaces.some((workspace) => workspace.id === args.workspace)) {
        return { reason: GONE };
      }
      return args.workspace === state.currentWorkspaceId
        ? { reason: 'That workspace is already open.' }
        : null;
    },
    describe: ({ args, state }) =>
      `Switch to ${state.workspaces.find((workspace) => workspace.id === args.workspace)?.name ?? 'a workspace'}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const workspace = state.workspaces.find((candidate) => candidate.id === args.workspace);
      if (workspace === undefined) {
        return { isOk: false, reason: GONE };
      }
      const result = await state.openWorkspace({
        id: workspace.id,
        title: workspace.name,
        onRunning: 'new-window',
      });
      return result.kind === 'opened'
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: 'Work is still running here. Switch from the workspace list.' };
    },
  },
});
