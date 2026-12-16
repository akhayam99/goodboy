import { closeShellPanel } from '../../../shared/shellFocus/closeShellPanel';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { DOCK_TOOLS } from './dockTools';
import { dockToolLabelOf } from './dockToolLabelOf';

type DockArgs = {
  readonly tool: string;
};

export const DOCK_CLOSE: AnyVoiceCommand = commandFromStoreWrite<DockArgs>({
  command: {
    id: 'dock.close',
    area: 'look',
    page: 'anywhere',
    args: { tool: { kind: 'choice', choices: DOCK_TOOLS } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'dock.open' },
    restoredText: 'Panel reopened',
    phrases: {
      it: ['chiudi il pannello del browser', 'chiudi il pannello', 'chiudi il terminale'],
      en: ['close the browser panel', 'close the panel', 'close the terminal'],
    },
    pre: ({ args, state }) =>
      selectGridTool({ state, kind: args.tool }) === null
        ? { reason: `The ${dockToolLabelOf({ tool: args.tool })} panel isn't open.` }
        : null,
    describe: ({ args }) => `Close the ${dockToolLabelOf({ tool: args.tool })} panel`,
    run: async ({ args, env }) => {
      if (selectGridTool({ state: env.getState(), kind: args.tool }) === null) {
        return {
          isOk: false,
          reason: `The ${dockToolLabelOf({ tool: args.tool })} panel isn't open.`,
        };
      }
      closeShellPanel({ key: args.tool });
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: args.tool }],
        inverse: { args: { tool: args.tool } },
      };
    },
  },
});
