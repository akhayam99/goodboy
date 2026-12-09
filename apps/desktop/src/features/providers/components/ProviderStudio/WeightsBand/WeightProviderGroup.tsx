import { useState } from 'react';
import type { ProviderId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../../providerLabel';
import { WeightModelRow } from './WeightModelRow';
import type { WeightRow } from './weightColumnsOf';
import type { WeightMoveParams, WeightSwitchParams } from './weightHandlerParams';

type Props = {
  readonly provider: ProviderId;
  readonly rows: ReadonlyArray<WeightRow>;
  readonly countLabel: string | null;
  readonly isDisabled: boolean;
  readonly onMove: (params: WeightMoveParams) => void;
  readonly onReset: (row: WeightRow) => void;
  readonly onSwitch: (params: WeightSwitchParams) => void;
};

const SHOWN_LIMIT = 6;

const SHOWN_WHEN_CUT = 4;

export const WeightProviderGroup = ({
  provider,
  rows,
  countLabel,
  isDisabled,
  onMove,
  onReset,
  onSwitch,
}: Props) => {
  const [isAll, setIsAll] = useState(false);
  const isCut = rows.length > SHOWN_LIMIT && !isAll;
  const shown = isCut ? rows.slice(0, SHOWN_WHEN_CUT) : rows;
  return (
    <div
      role="group"
      aria-label={PROVIDER_LABEL[provider]}
      className="flex min-w-0 flex-col gap-tight"
    >
      <header className="flex min-w-0 items-center gap-tight px-1 text-meta text-muted-foreground">
        <ProviderGlyph id={provider} size={ICON_SIZE.control} />
        <span className="min-w-0 flex-1 truncate">{PROVIDER_LABEL[provider]}</span>
        {countLabel === null ? null : <span className="shrink-0">{countLabel}</span>}
      </header>
      <ul className="flex min-w-0 flex-col">
        {shown.map((row) => (
          <WeightModelRow
            key={row.key}
            row={row}
            isDisabled={isDisabled}
            onMove={(weight) => onMove({ row, weight })}
            onReset={() => onReset(row)}
            onSwitch={(isOn) => onSwitch({ row, isOn })}
          />
        ))}
      </ul>
      {isCut ? (
        <Button size="sm" variant="ghost" onClick={() => setIsAll(true)}>
          {`Show ${rows.length - SHOWN_WHEN_CUT} more ${PROVIDER_LABEL[provider]} models`}
        </Button>
      ) : null}
    </div>
  );
};
