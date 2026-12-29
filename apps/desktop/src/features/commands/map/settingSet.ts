import type { WorkspaceId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { voiceSettingOf } from './voiceSettingOf';
import { VOICE_SETTINGS } from './voiceSettings';
import { isOffered } from '../../../shared/platform/isOffered';

type SettingArgs = {
  readonly setting: string;
  readonly value: string;
  readonly workspace?: WorkspaceId;
};

const SETTING_KEYS: ReadonlyArray<string> = VOICE_SETTINGS.map(({ key }) => key);

const VALUE_CHOICES: ReadonlyArray<string> = [
  ...new Set(VOICE_SETTINGS.flatMap(({ options }) => options)),
];

const NO_SETTING = "That setting can't be changed by voice.";
const NO_WORKSPACE = 'Open a workspace first.';
const NOT_SAVED = "Couldn't save the setting. It stays as it was.";

type TextParams = {
  readonly args: SettingArgs;
};

const settingTextOf = ({ args }: TextParams): string =>
  `Set ${voiceSettingOf({ key: args.setting })?.label ?? 'the setting'} to ${args.value}`;

export const SETTING_SET: AnyVoiceCommand = commandFromStoreWrite<SettingArgs>({
  command: {
    id: 'setting.set',
    area: 'navigation',
    page: 'anywhere',
    args: {
      setting: { kind: 'setting', choices: SETTING_KEYS },
      value: { kind: 'choice', choices: VALUE_CHOICES },
      workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'setting.set' },
    restoredText: 'Setting restored',
    phrases: {
      it: ['spegni le notifiche quando sono via', 'imposta la lunghezza delle risposte a breve'],
      en: [
        ...(isOffered({ thing: 'iconNumber' }) ? ['turn off the dock badge'] : []),
        'set the reply length to brief',
      ],
      ...(isOffered({ thing: 'iconNumber' }) && {
        es: ['apaga la insignia del dock'],
        fr: ['désactive le badge du dock'],
        de: ['schalte das Dock-Badge aus'],
      }),
    },
    pre: ({ args, state }) => {
      const setting = voiceSettingOf({ key: args.setting });
      if (setting === undefined) {
        return { reason: NO_SETTING };
      }
      if (!setting.options.includes(args.value)) {
        return { reason: `${setting.label} takes ${setting.options.join(', ')}.` };
      }
      if (setting.scope === 'workspace' && args.workspace === undefined) {
        return { reason: NO_WORKSPACE };
      }
      const workspaceId = args.workspace ?? null;
      const blocked = setting.blockedFrom?.({ state, workspaceId, value: args.value }) ?? null;
      if (blocked !== null) {
        return { reason: blocked };
      }
      const current = setting.read({ state, workspaceId });
      return current === args.value ? { reason: `${setting.label} is already ${current}.` } : null;
    },
    confirmNow: ({ args }) =>
      voiceSettingOf({ key: args.setting })?.shouldAsk === true
        ? { text: settingTextOf({ args }), verb: 'Change', canUndoUnasked: true }
        : null,
    describe: ({ args }) => settingTextOf({ args }),
    run: async ({ args, env }) => {
      const setting = voiceSettingOf({ key: args.setting });
      if (setting === undefined) {
        return { isOk: false, reason: NO_SETTING };
      }
      const workspaceId = args.workspace ?? null;
      if (setting.scope === 'workspace' && workspaceId === null) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      const state = env.getState();
      const previous = setting.read({ state, workspaceId });
      try {
        await setting.write({ state, workspaceId, value: args.value });
      } catch {
        return { isOk: false, reason: NOT_SAVED };
      }
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: setting.key }],
        inverse: {
          args: {
            setting: setting.key,
            value: previous,
            ...(workspaceId === null ? {} : { workspace: workspaceId }),
          },
        },
      };
    },
  },
});
