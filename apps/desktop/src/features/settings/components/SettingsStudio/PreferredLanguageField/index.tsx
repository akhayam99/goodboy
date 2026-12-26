import { PREFERRED_LANGUAGES } from '@goodboy/core/language';
import type { WorkspaceId } from '@goodboy/types';
import { Listbox } from '@goodboy/ui';
import { AUTO_LANGUAGE, usePreferredLanguage } from '../../../hooks/usePreferredLanguage';
import { SettingRow } from '../SettingRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const LABEL = 'Language';

const OPTIONS = [
  { value: AUTO_LANGUAGE, label: 'Auto' },
  ...PREFERRED_LANGUAGES.map((language) => ({ value: language.code, label: language.nativeName })),
];

export const PreferredLanguageField = ({ workspaceId }: Props) => {
  const language = usePreferredLanguage({ workspaceId });
  return (
    <SettingRow
      label={LABEL}
      rowKey="preferred-language"
      help={
        language.value === AUTO_LANGUAGE ? 'The language you write in.' : 'Whatever you write in.'
      }
      isChanged={language.value !== AUTO_LANGUAGE}
      onReset={() => void language.save({ value: AUTO_LANGUAGE })}
      save={language}
    >
      <Listbox
        size="sm"
        value={language.value}
        options={OPTIONS}
        onChange={(value) => void language.save({ value })}
        ariaLabel={LABEL}
      />
    </SettingRow>
  );
};
