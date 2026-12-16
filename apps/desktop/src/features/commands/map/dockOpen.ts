import { toggleBrowserDock } from '../../browser/toggleBrowserDock';
import { toggleTerminalDock } from '../../terminal/toggleTerminalDock';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { DOCK_TOOLS } from './dockTools';
import { dockToolLabelOf } from './dockToolLabelOf';

type DockArgs = {
  readonly tool: string;
};

export const DOCK_OPEN: AnyVoiceCommand = commandFromStoreWrite<DockArgs>({
  command: {
    id: 'dock.open',
    area: 'look',
    page: 'anywhere',
    args: { tool: { kind: 'choice', choices: DOCK_TOOLS } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'dock.close' },
    phrases: {
      it: ['apri il pannello del browser', 'apri il pannello di monitoraggio'],
      en: ['open the browser panel', 'open the monitoring panel'],
    },
    pre: ({ state }) =>
      state.currentWorkspaceId === null ? { reason: 'Open a workspace first.' } : null,
    describe: ({ args }) => `Open the ${dockToolLabelOf({ tool: args.tool })} panel`,
    run: async ({ args, env }) => {
      const state = env.getState();
      if (selectGridTool({ state, kind: args.tool }) !== null) {
        return { isOk: true, touched: [{ kind: 'setting', id: args.tool }] };
      }
      if (args.tool === 'terminal') {
        toggleTerminalDock({ isToggle: false });
      }
      if (args.tool === 'browser') {
        toggleBrowserDock({ isToggle: false });
      }
      if (args.tool === 'monitoring') {
        state.openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
      }
      if (args.tool === 'ask') {
        state.openDrawer({ kind: 'ask', sessionId: state.currentSessionId, payload: null });
      }
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: args.tool }],
        inverse: { args: { tool: args.tool } },
      };
    },
  },
});
