import type { ReactNode } from 'react';
import { ChevronRight } from '@goodboy/ui/icons';
import { ICON_SIZE, InteractiveRow } from '@goodboy/ui';

type Props = {
  readonly id: string;
  readonly glyph: ReactNode;
  readonly name: string;
  readonly verb: string;
  readonly onOpen: () => void;
};

export const SetupTile = ({ id, glyph, name, verb, onOpen }: Props) => (
  <InteractiveRow
    label={`${name}, ${verb}`}
    isSelected={false}
    onOpen={onOpen}
    radius="lg"
    dataAttributes={{ 'data-connection-setup': id }}
    frameClassName="border border-border-soft bg-subtle"
    className="flex min-w-0 flex-col gap-tight p-default"
  >
    <span className="flex min-w-0 items-center gap-tight">
      {glyph}
      <span className="min-w-0 flex-1 truncate text-ui text-foreground">{name}</span>
      <span className="flex shrink-0 items-center gap-1 text-meta text-muted-foreground">
        {verb}
        <ChevronRight size={ICON_SIZE.row} aria-hidden />
      </span>
    </span>
  </InteractiveRow>
);
