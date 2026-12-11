import type { ModelKey } from '@goodboy/types';
import { PickerChip } from './PickerChip';

type SubChoiceOption = {
  readonly id: string;
  readonly label: string;
  readonly modelKey?: ModelKey;
};

type SelectParams = {
  readonly option: SubChoiceOption;
};

type Props = {
  readonly label: string;
  readonly options: ReadonlyArray<SubChoiceOption>;
  readonly activeId: string | null;
  readonly hiddenKeys?: ReadonlySet<ModelKey>;
  readonly onSelect: (params: SelectParams) => void;
};

export const SubChoice = ({ label, options, activeId, hiddenKeys, onSelect }: Props) => (
  <div className="flex items-start gap-tight pl-8 pr-tight">
    <span className="w-12 shrink-0 pt-1 text-chip text-muted-foreground">{label}</span>
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <PickerChip
          key={option.id}
          label={option.label}
          active={option.id === activeId}
          isHiddenInPicker={option.modelKey != null && (hiddenKeys?.has(option.modelKey) ?? false)}
          onSelect={() => onSelect({ option })}
        />
      ))}
    </div>
  </div>
);
