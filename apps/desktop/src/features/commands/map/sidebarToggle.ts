import { SETTING_SIDEBAR_HIDDEN } from '../../settings/settings';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type SidebarArgs = {
  readonly mode: string;
};

export const SIDEBAR_TOGGLE: AnyVoiceCommand = commandFromStoreWrite<SidebarArgs>({
  command: {
    id: 'sidebar.toggle',
    area: 'look',
    page: 'anywhere',
    args: { mode: { kind: 'choice', choices: ['show', 'hide'] } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'sidebar.toggle' },
    restoredText: 'Sidebar restored',
    phrases: {
      it: ['nascondi la sidebar', 'mostra la sidebar'],
      en: ['hide the sidebar', 'show the sidebar'],
    },
    pre: () => null,
    describe: ({ args }) => (args.mode === 'hide' ? 'Hide the sidebar' : 'Show the sidebar'),
    run: async ({ args, env }) => {
      const state = env.getState();
      const wasHidden = state.settings[SETTING_SIDEBAR_HIDDEN] === '1';
      try {
        await state.saveSetting(SETTING_SIDEBAR_HIDDEN, args.mode === 'hide' ? '1' : '0');
      } catch {
        return { isOk: false, reason: "Couldn't change the sidebar." };
      }
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'sidebar' }],
        inverse: { args: { mode: wasHidden ? 'hide' : 'show' } },
      };
    },
  },
});
