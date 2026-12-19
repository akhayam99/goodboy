import { SegmentedTabs, type SegmentedTabOption } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { languageNameOf } from '../../languageNameOf';

type Props = {
  readonly codes: ReadonlyArray<string>;
  readonly language: string | null;
  readonly onChange: (language: string | null) => void;
};

const ALL = 'all';

export const EarlierLanguageFilter = ({ codes, language, onChange }: Props) => {
  if (codes.length < 2) {
    return null;
  }
  const options: ReadonlyArray<SegmentedTabOption> = [
    { value: ALL, label: 'All' },
    ...codes.map((code) => ({
      value: code,
      label: code.toUpperCase(),
      ariaLabel: languageNameOf({ code }) ?? code,
    })),
  ];
  return (
    <SegmentedTabs
      size="sm"
      value={language ?? ALL}
      options={options}
      ariaLabel={NAMES.filterEarlierLanguage}
      onChange={(value) => onChange(value === ALL ? null : value)}
    />
  );
};
