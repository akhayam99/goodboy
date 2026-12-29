import { useState } from 'react';
import { Button, ICON_SIZE, TruncatedText } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import type { ModelRowHandlers } from './modelTargetOf';
import { weightRowLabelOf } from './weightRowLabelOf';
import type { WeightRow } from './weightViewOf';

type Props = {
  readonly row: WeightRow;
  readonly handlers: ModelRowHandlers;
};

export const OffModelRow = ({ row, handlers }: Props) => {
  const [isTurningOn, setIsTurningOn] = useState(false);
  const label = weightRowLabelOf({ row });
  const turnOn = async (): Promise<void> => {
    setIsTurningOn(true);
    try {
      await handlers.onSwitch({ row, isOn: true });
    } finally {
      setIsTurningOn(false);
    }
  };
  return (
    <li className="flex h-7 min-w-0 items-center gap-tight">
      <ProviderGlyph id={row.provider} size={ICON_SIZE.row} />
      <TruncatedText className="min-w-0 text-ui text-muted-foreground">{label}</TruncatedText>
      <Button
        size="xs"
        variant="ghost"
        aria-label={`Turn on ${label}`}
        isBusy={isTurningOn}
        onClick={() => void turnOn()}
      >
        Turn on
      </Button>
    </li>
  );
};
