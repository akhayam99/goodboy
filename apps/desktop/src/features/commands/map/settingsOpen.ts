import { openSettings } from '../../settings/openSettings';
import { openWorkspacePage } from '../../workspace/openWorkspacePage';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { SETTINGS_SECTIONS } from './settingsSections';

type SettingsArgs = {
  readonly section: string;
};

type ChoiceParams = {
  readonly choice: string;
};

const settingsSectionOf = ({ choice }: ChoiceParams) =>
  SETTINGS_SECTIONS.find((candidate) => candidate.choice === choice);

export const SETTINGS_OPEN: AnyVoiceCommand = commandFromStoreWrite<SettingsArgs>({
  command: {
    id: 'settings.open',
    area: 'navigation',
    page: 'anywhere',
    args: { section: { kind: 'setting', choices: SETTINGS_SECTIONS.map(({ choice }) => choice) } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['portami alle impostazioni dei modelli', 'apri le impostazioni'],
      en: ['open the model settings', 'open settings'],
    },
    pre: ({ args, state }) => {
      const found = settingsSectionOf({ choice: args.section });
      if (found === undefined) {
        return { reason: "That settings page doesn't exist." };
      }
      return found.scope === 'workspace' && state.currentWorkspaceId === null
        ? { reason: 'Open a workspace first.' }
        : null;
    },
    describe: ({ args }) =>
      `Open the ${SETTINGS_SECTIONS.find(({ choice }) => choice === args.section)?.label ?? 'app'} settings`,
    run: async ({ args }) => {
      const found = settingsSectionOf({ choice: args.section });
      if (found === undefined) {
        return { isOk: false, reason: "That settings page doesn't exist." };
      }
      if (found.scope === 'workspace') {
        openWorkspacePage({ section: found.section });
        return { isOk: true, touched: [{ kind: 'setting', id: found.choice }] };
      }
      openSettings({ scope: 'app', section: found.section });
      return { isOk: true, touched: [{ kind: 'setting', id: found.choice }] };
    },
  },
});
