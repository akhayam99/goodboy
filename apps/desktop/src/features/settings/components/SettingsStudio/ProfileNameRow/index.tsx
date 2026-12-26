import { useState } from 'react';
import { Input } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { useAppSettingSave } from '../../../hooks/useAppSettingSave';
import { useProfileName } from '../../../hooks/useProfileName';
import { SETTING_PROFILE_NAME } from '../../../settings';
import { SettingRow } from '../SettingRow';

type TextParams = {
  readonly value: string;
};

const NAME_SETTING = {
  encode: ({ value }: TextParams): string => value,
  display: ({ value }: TextParams): string => (value === '' ? 'empty' : value),
};

export const ProfileNameRow = () => {
  const saved = useAppStore((state) => state.settings[SETTING_PROFILE_NAME] ?? '').trim();
  const { name, isFromGit } = useProfileName();
  const save = useAppSettingSave({
    settingKey: SETTING_PROFILE_NAME,
    saved,
    ...NAME_SETTING,
    failureTitle: "Couldn't save your name",
  });
  const [draft, setDraft] = useState<string | null>(null);

  const commit = (): void => {
    if (draft === null) {
      return;
    }
    const next = draft.trim();
    setDraft(null);
    if (next === saved) {
      return;
    }
    void save.save({ value: next });
  };

  return (
    <SettingRow
      label="Your name"
      rowKey="profile-name"
      help={isFromGit ? 'From git. Write another one to change it.' : 'Shown in the left column.'}
      save={save}
    >
      <Input
        type="text"
        size="sm"
        value={draft ?? save.value}
        placeholder={isFromGit ? name : 'Name'}
        autoComplete="off"
        aria-label="Your name"
        className="w-56"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            commit();
          }
        }}
      />
    </SettingRow>
  );
};
