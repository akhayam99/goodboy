import { useState } from 'react';
import { Collapsible } from '@goodboy/ui';
import { roomLineOf } from './roomLineOf';
import { WeightProviderGroup } from './WeightProviderGroup';
import { WEIGHT_COPY } from './weightCopy';
import type { WeightColumn as Column, WeightRow } from './weightColumnsOf';
import type { WeightMoveParams, WeightSwitchParams } from './weightHandlerParams';

type Props = {
  readonly column: Column;
  readonly isDisabled: boolean;
  readonly onMove: (params: WeightMoveParams) => void;
  readonly onReset: (row: WeightRow) => void;
  readonly onSwitch: (params: WeightSwitchParams) => void;
};

export const WeightColumn = ({ column, isDisabled, onMove, onReset, onSwitch }: Props) => {
  const [isOlderOpen, setIsOlderOpen] = useState(false);
  const copy = WEIGHT_COPY[column.weight];
  const olderCount = column.providers.reduce((total, entry) => total + entry.older.length, 0);
  const groups = column.providers.filter((entry) => entry.current.length > 0);
  const olderGroups = column.providers.filter((entry) => entry.older.length > 0);
  return (
    <section
      aria-label={`${copy.label} models`}
      data-weight-column={column.weight}
      className="flex min-w-0 flex-1 flex-col gap-default"
    >
      <header className="flex min-w-0 flex-col">
        <h3 className="text-ui text-foreground">{copy.label}</h3>
        <p className="text-meta text-faint-foreground">{copy.job}</p>
        <p className="text-meta text-faint-foreground">{roomLineOf({ column })}</p>
      </header>
      {groups.map((entry) => (
        <WeightProviderGroup
          key={entry.provider}
          provider={entry.provider}
          rows={entry.current}
          countLabel={`${entry.onCount} on`}
          isDisabled={isDisabled}
          onMove={onMove}
          onReset={onReset}
          onSwitch={onSwitch}
        />
      ))}
      {olderCount === 0 ? null : (
        <Collapsible
          open={isOlderOpen}
          onOpenChange={setIsOlderOpen}
          trigger={
            <span className="flex items-center justify-between text-meta">
              <span>Older versions</span>
              <span className="text-faint-foreground">{olderCount}</span>
            </span>
          }
        >
          <div className="flex flex-col gap-default">
            {olderGroups.map((entry) => (
              <WeightProviderGroup
                key={entry.provider}
                provider={entry.provider}
                rows={entry.older}
                countLabel={null}
                isDisabled={isDisabled}
                onMove={onMove}
                onReset={onReset}
                onSwitch={onSwitch}
              />
            ))}
          </div>
        </Collapsible>
      )}
    </section>
  );
};
