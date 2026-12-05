import { useState } from 'react';
import { EmptyLine, ScrollFade, SearchField } from '@goodboy/ui';
import type { ModelAxes, ModelKey } from '@goodboy/types';
import { PickerChip } from './PickerChip';

type Axis = NonNullable<ModelAxes['version']>;

type Props = {
  readonly axis: Axis;
  readonly hiddenKeys: ReadonlySet<ModelKey> | undefined;
  readonly onSelect: (modelKey: ModelKey) => void;
};

export const ModelList = ({ axis, hiddenKeys, onSelect }: Props) => {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = axis.options.filter(
    (option) => needle === '' || option.label.toLowerCase().includes(needle),
  );
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <SearchField
        ariaLabel={`Search ${axis.label.toLowerCase()}s`}
        value={query}
        onChange={setQuery}
      />
      <ScrollFade className="max-h-48 rounded-lg bg-background p-1">
        <div role="group" aria-label={axis.label} className="flex flex-wrap gap-1">
          {shown.length === 0 ? <EmptyLine className="px-2">Nothing matches</EmptyLine> : null}
          {shown.map((option) => (
            <PickerChip
              key={option.id}
              label={option.label}
              active={option.id === axis.activeId}
              isHiddenInPicker={hiddenKeys?.has(option.modelKey) ?? false}
              onSelect={() => onSelect(option.modelKey)}
            />
          ))}
        </div>
      </ScrollFade>
    </div>
  );
};
