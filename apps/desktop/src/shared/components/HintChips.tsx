import { Chip } from '@goodboy/ui';

type Props = {
  readonly chips: ReadonlyArray<string>;
  readonly onPick: (chip: string) => void;
};

export const HintChips = ({ chips, onPick }: Props) => (
  <div role="group" aria-label="Hint ideas" className="flex min-w-0 flex-wrap gap-1">
    {chips.map((chip) => (
      <Chip
        key={chip}
        as="button"
        tone="neutral"
        kind="reference"
        label={chip}
        onClick={() => onPick(chip)}
      />
    ))}
  </div>
);
