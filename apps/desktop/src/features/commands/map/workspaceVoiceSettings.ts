import type { WorkspaceSettingField } from '../../settings/pageKeys';
import { applyWorkspaceSettings } from '../../settings/workspaceSettings/plan';
import { workspaceSettingsSnapshot } from '../../settings/workspaceSettings/snapshot';
import { effectiveValue, fieldDef, type FieldValue } from '../../settings/workspaceSettings/fields';
import type { VoiceSetting } from './voiceSetting';

type FieldParams = {
  readonly field: WorkspaceSettingField;
};

type ValueParams = {
  readonly value: FieldValue;
};

type FlagParams = {
  readonly isOn: boolean;
};

const FLAG_OPTIONS: ReadonlyArray<string> = ['on', 'off'];

const VOICE_FIELDS: ReadonlyArray<WorkspaceSettingField> = [
  'attribution',
  'parallelAgents',
  'verbosity',
  'afterMerge',
  'replyVoice',
  'resolveOnGithub',
  'editPostedReply',
  'resolveCommitStyle',
];

const ACTS_LATER: ReadonlySet<WorkspaceSettingField> = new Set([
  'afterMerge',
  'parallelAgents',
  'resolveOnGithub',
]);

const flagWord = ({ isOn }: FlagParams): string => (isOn ? 'on' : 'off');

const settingWordOf = ({ value }: ValueParams): string =>
  typeof value === 'boolean' ? flagWord({ isOn: value }) : String(value);

const settingOf = ({ field }: FieldParams): VoiceSetting => {
  const def = fieldDef({ field });
  return {
    key: field,
    label: def.label,
    scope: 'workspace',
    shouldAsk: ACTS_LATER.has(field),
    options: def.options ?? FLAG_OPTIONS,
    read: ({ state, workspaceId }) =>
      workspaceId === null
        ? ''
        : settingWordOf({
            value: effectiveValue({
              def,
              snapshot: workspaceSettingsSnapshot({ state, workspaceId }),
            }),
          }),
    write: async ({ state, workspaceId, value }) => {
      if (workspaceId === null) {
        throw new Error('Open a workspace first.');
      }
      await applyWorkspaceSettings({
        state,
        workspaceId,
        writes: [def.write(def.options === null ? value === 'on' : value)],
      });
    },
  };
};

export const WORKSPACE_VOICE_SETTINGS: ReadonlyArray<VoiceSetting> = VOICE_FIELDS.map((field) =>
  settingOf({ field }),
);
