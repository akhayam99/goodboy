import { maximizeShellPanel } from '../../../shared/shellFocus/maximizeShellPanel';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { DOCK_TOOLS } from './dockTools';
import { dockToolLabelOf } from './dockToolLabelOf';
import { isOffered } from '../../../shared/platform/isOffered';

type DockArgs = {
  readonly tool: string;
};

export const DOCK_MAXIMIZE: AnyVoiceCommand = commandFromStoreWrite<DockArgs>({
  command: {
    id: 'dock.maximize',
    area: 'look',
    page: 'anywhere',
    args: { tool: { kind: 'choice', choices: DOCK_TOOLS } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: [
        ...(isOffered({ thing: 'browserPane' }) ? ['massimizza il browser'] : []),
        'ingrandisci il pannello',
      ],
      en: [
        ...(isOffered({ thing: 'browserPane' }) ? ['maximize the browser'] : []),
        'make the panel full size',
      ],
    },
    pre: ({ args, state }) =>
      selectGridTool({ state, kind: args.tool }) === null
        ? { reason: `The ${dockToolLabelOf({ tool: args.tool })} panel isn't open.` }
        : null,
    describe: ({ args }) => `Maximize the ${dockToolLabelOf({ tool: args.tool })} panel`,
    run: async ({ args }) => {
      maximizeShellPanel({ key: args.tool });
      return { isOk: true, touched: [{ kind: 'setting', id: args.tool }] };
    },
  },
});
