import type { ReactNode } from 'react';
import { ICON_SIZE, IconButton } from '@goodboy/ui';
import { Plus, Send } from '@goodboy/ui/icons';
import { ProviderGlyph } from '../../../../../../shared/components/RoutingPicker/ProviderGlyph';

type Props = {
  readonly placeholder: string;
  readonly level: ReactNode;
  readonly model: string | null;
};

export const TargetComposer = ({ placeholder, level, model }: Props) => (
  <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
    <p className="text-body text-faint-foreground">{placeholder}</p>
    <div className="flex items-center gap-2">
      <IconButton icon={Plus} label="Attach" size="xs" iconSize={ICON_SIZE.control} />
      {level}
      <span className="flex-1" />
      {model === null ? null : (
        <span className="flex items-center gap-2 text-meta text-muted-foreground">
          <ProviderGlyph id="anthropic" />
          <span className="text-foreground">{model}</span>
          <span>· High</span>
        </span>
      )}
      <IconButton icon={Send} label="Send" size="xs" iconSize={ICON_SIZE.control} />
    </div>
  </div>
);
