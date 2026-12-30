import type { SessionId } from '@goodboy/types';
import { isOffered } from '../../../shared/platform/isOffered';
import { toggleBrowserDock } from '../../browser/toggleBrowserDock';
import { toggleTerminalDock } from '../../terminal/toggleTerminalDock';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { DOCK_TOOLS } from './dockTools';
import { dockToolLabelOf } from './dockToolLabelOf';
import { sessionLabelOf } from './sessionLabelOf';

type DockArgs = {
  readonly tool: string;
  readonly session?: SessionId;
};

export const DOCK_OPEN: AnyVoiceCommand = commandFromStoreWrite<DockArgs>({
  command: {
    id: 'dock.open',
    area: 'look',
    page: 'anywhere',
    args: {
      tool: { kind: 'choice', choices: DOCK_TOOLS },
      session: { kind: 'session', isOptional: true, isScreenDefault: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'dock.close' },
    restoredText: 'Panel closed again',
    phrases: isOffered({ thing: 'browserPane' })
      ? {
          it: ['apri il pannello del browser', 'apri il pannello di monitoraggio'],
          en: ['open the browser panel', 'open the monitoring panel'],
        }
      : { it: ['apri il pannello del terminale'], en: ['open the terminal panel'] },
    pre: ({ args, state }) => {
      if (state.currentWorkspaceId === null) {
        return { reason: 'Open a workspace first.' };
      }
      if (args.tool === 'browser' && !isOffered({ thing: 'browserPane' })) {
        return { reason: "The browser panel isn't on Windows yet." };
      }
      if (args.tool === 'ask' && args.session === undefined) {
        return { reason: 'Say which session to ask about.' };
      }
      return null;
    },
    describe: ({ args, state }) =>
      args.tool === 'ask' && args.session !== undefined
        ? `Open the ${dockToolLabelOf({ tool: args.tool })} panel on ${sessionLabelOf({ state, sessionId: args.session })}`
        : `Open the ${dockToolLabelOf({ tool: args.tool })} panel`,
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
      if (args.tool === 'assistant') {
        state.openDrawer({ kind: 'assistant', sessionId: null, payload: null });
      }
      if (args.tool === 'ask') {
        state.openDrawer({ kind: 'ask', sessionId: args.session ?? null, payload: null });
      }
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: args.tool }],
        inverse: { args: { tool: args.tool } },
      };
    },
  },
});
