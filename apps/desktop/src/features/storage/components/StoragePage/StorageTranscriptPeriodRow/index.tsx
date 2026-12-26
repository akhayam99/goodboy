import { Listbox } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import {
  STORAGE_TRANSCRIPT_PERIOD_KEY,
  TRANSCRIPT_PERIOD_NEVER,
  TRANSCRIPT_PERIOD_OPTIONS,
  transcriptPeriodOf,
} from '../../../../../store/slices/storage/storageSettings';
import { useAppSettingSave } from '../../../../settings/appSettingSave';
import { SettingRow } from '../../../../settings/settingRow';

const DEFAULT_PERIOD = transcriptPeriodOf({ settings: {} });

type ValueParams = {
  readonly value: string;
};

const periodLabelOf = ({ value }: ValueParams): string =>
  value === TRANSCRIPT_PERIOD_NEVER ? 'Never' : `${value} days`;

export const StorageTranscriptPeriodRow = () => {
  const saved = useAppStore((state) => transcriptPeriodOf({ settings: state.settings }));
  const save = useAppSettingSave({
    settingKey: STORAGE_TRANSCRIPT_PERIOD_KEY,
    saved,
    encode: ({ value }) => value,
    display: periodLabelOf,
    failureTitle: "Couldn't save how long transcripts stay",
  });

  return (
    <SettingRow
      label="Delete archived transcripts after"
      rowKey="transcript-period"
      help="Open sessions keep their transcripts, however old."
      isChanged={save.value !== DEFAULT_PERIOD}
      onReset={() => void save.save({ value: DEFAULT_PERIOD })}
      save={save}
    >
      <Listbox
        ariaLabel="Delete archived transcripts after"
        size="sm"
        value={save.value}
        options={TRANSCRIPT_PERIOD_OPTIONS.map((value) => ({
          value,
          label: periodLabelOf({ value }),
        }))}
        onChange={(next) => void save.save({ value: next })}
      />
    </SettingRow>
  );
};
