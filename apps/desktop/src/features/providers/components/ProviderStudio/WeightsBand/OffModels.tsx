import { useState } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { SettingsFold } from '../../../../../shared/components/SettingsFold';
import type { ModelRowHandlers } from './modelTargetOf';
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
      <p className="text-meta text-muted-foreground">Off in every workspace and in every picker.</p>
      <ul aria-label="Models that are off" className="flex min-w-0 flex-col">
        {rows.map((row) => (
          <li
            key={`${row.provider}:${row.key}`}
            className="flex h-7 min-w-0 items-center gap-tight"
          >
            <ProviderGlyph id={row.provider} size={ICON_SIZE.row} />
            <span className="min-w-0 truncate text-ui text-muted-foreground">
              {`${row.name} ${row.version}`}
            </span>
            <Button
              size="xs"
              variant="ghost"
              aria-label={`Turn on ${row.name} ${row.version}`}
              onClick={() => void handlers.onSwitch({ row, isOn: true })}
            >
              Turn on
            </Button>
          </li>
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
