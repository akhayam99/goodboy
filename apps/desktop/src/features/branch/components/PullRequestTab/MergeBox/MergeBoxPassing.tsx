import { Check } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly passing: ReadonlyArray<string>;
};

export const MergeBoxPassing = ({ passing }: Props) =>
  passing.length === 0 ? null : (
    <p
      data-testid="merge-passing"
      className="flex min-h-9 min-w-0 items-center gap-tight px-3 py-2 text-meta text-muted-foreground"
    >
      <Check size={ICON_SIZE.control} aria-hidden className="shrink-0 text-success" />
      <span className="min-w-0">{passing.join(' · ')}</span>
    </p>
  );
