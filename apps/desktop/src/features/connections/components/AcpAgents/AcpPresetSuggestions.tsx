import type { AcpPreset } from '@goodboy/core/providers';
import { Chip, ICON_SIZE } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';

type Props = {
  readonly presets: ReadonlyArray<AcpPreset>;
  readonly onPick: (preset: AcpPreset) => void;
};

export const AcpPresetSuggestions = ({ presets, onPick }: Props) => (
  <div
    role="group"
    aria-label="Agents you can add"
    className="flex min-h-7 flex-wrap items-center gap-tight text-meta text-faint-foreground"
  >
    <span>Add one you use:</span>
    {presets.map((preset) => (
      <Chip
        key={preset.key}
        as="button"
        tone="neutral"
        kind="reference"
        icon={<Plus size={ICON_SIZE.row} aria-hidden />}
        label={preset.name}
        ariaLabel={`Add ${preset.name}`}
        onClick={() => onPick(preset)}
      />
    ))}
  </div>
);
