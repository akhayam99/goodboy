import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { SettingsFold } from '../../../../../shared/components/SettingsFold';
import type { ModelRowHandlers } from './modelTargetOf';
import { OffModelRow } from './OffModelRow';
import type { WeightRow, WeightView } from './weightViewOf';

type Props = {
  readonly view: WeightView;
  readonly handlers: ModelRowHandlers;
};

export const OffModels = ({ view, handlers }: Props) => {
  const [isOlderShown, setIsOlderShown] = useState(false);
  const count = view.off.length + view.olderOff.length;
  if (count === 0) {
    return null;
  }
  const rows: ReadonlyArray<WeightRow> = isOlderShown ? [...view.off, ...view.olderOff] : view.off;
  return (
    <SettingsFold label="Off" note={String(count)}>
      <p className="text-meta text-muted-foreground">
        Out of every picker. A model you picked by hand still runs.
      </p>
      <ul aria-label="Models that are off" className="flex min-w-0 flex-col">
        {rows.map((row) => (
          <OffModelRow key={`${row.provider}:${row.key}`} row={row} handlers={handlers} />
        ))}
      </ul>
      {view.olderOff.length === 0 || isOlderShown ? null : (
        <Button
          size="xs"
          variant="ghost"
          className="self-start"
          onClick={() => setIsOlderShown(true)}
        >
          {view.olderOff.length === 1
            ? 'Show 1 older version'
            : `Show ${view.olderOff.length} older versions`}
        </Button>
      )}
    </SettingsFold>
  );
};
