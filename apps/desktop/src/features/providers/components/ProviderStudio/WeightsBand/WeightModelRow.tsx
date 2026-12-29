import type { KeyboardEvent } from 'react';
import { cn, FOCUS_RING, ICON_SIZE, TruncatedText } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { ObjectMenuTrigger } from '../../../../actions/ObjectMenuTrigger';
import { ObjectOverflowMenu } from '../../../../actions/ObjectOverflowMenu';
import { PROVIDER_LABEL } from '../../../providerLabel';
import { modelTargetOf, type ModelRowHandlers } from './modelTargetOf';
import { WEIGHT_COPY } from './weightCopy';
import { WEIGHT_ORDER } from './weightOrder';
import { weightRowLabelOf } from './weightRowLabelOf';
import type { WeightRow } from './weightViewOf';

type Props = {
  readonly row: WeightRow;
  readonly handlers: ModelRowHandlers;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLLIElement>;
};

const STEP_OF_KEY: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 };

export const WeightModelRow = ({ row, handlers }: Props) => {
  const label = weightRowLabelOf({ row });
  const target = modelTargetOf({ row, handlers });

  const onMoveKey = ({ event }: KeyParams): void => {
    const step = STEP_OF_KEY[event.key];
    if (!event.altKey || step === undefined || event.target !== event.currentTarget) {
      return;
    }
    const weight = WEIGHT_ORDER[WEIGHT_ORDER.indexOf(row.weight) + step];
    if (weight === undefined) {
      return;
    }
    event.preventDefault();
    void handlers.onMove({ row, weight });
  };

  return (
    <ObjectMenuTrigger target={target} anchorKey={`model:${row.provider}:${row.key}`}>
      {(menu) => (
        <li
          tabIndex={0}
          data-row={`${row.provider}:${row.key}`}
          data-weight-row={`${row.provider}:${row.key}`}
          aria-label={`${label}, ${PROVIDER_LABEL[row.provider]}, ${WEIGHT_COPY[row.weight].label}. Alt plus arrow left or right moves it.`}
          onContextMenu={menu.onContextMenu}
          onKeyDown={(event) => {
            onMoveKey({ event });
            menu.onKeyDown(event);
          }}
          className={cn(
            'group/model flex h-7 min-w-0 select-none items-center gap-tight rounded-md px-2 hover:bg-hover',
            FOCUS_RING,
          )}
        >
          <ProviderGlyph id={row.provider} size={ICON_SIZE.row} />
          <span className="flex min-w-0 flex-1 items-center gap-tight">
            <TruncatedText className="min-w-0 text-ui text-foreground">{label}</TruncatedText>
            {row.isMoved ? (
              <span className="shrink-0 text-meta text-faint-foreground">moved</span>
            ) : null}
          </span>
          <span className="row-actions flex shrink-0">
            <ObjectOverflowMenu target={target} label={`Move ${label} or turn it off`} />
          </span>
        </li>
      )}
    </ObjectMenuTrigger>
  );
};
