import type { ModelOutcomeRow as ModelOutcome } from '@goodboy/db/model-outcomes';
import { STRIPED_ROW, cn } from '@goodboy/ui';
import { RoutingLabel } from '../../../../../shared/components/RoutingLabel';
import { modelOutcomeFigures } from '../../../utils/modelOutcomeFigures';
import { OutcomeCell } from './OutcomeCell';

type Props = {
  readonly row: ModelOutcome;
  readonly isStriped: boolean;
};

const COUNT_CELL = 'px-2 py-2 text-right tabular-nums text-foreground';

export const ModelOutcomeRow = ({ row, isStriped }: Props) => {
  const figures = modelOutcomeFigures({ row });
  return (
    <tr
      data-outcome={`${row.role}//${row.model}`}
      className={cn('align-top hover:[&>*]:bg-hover', isStriped && STRIPED_ROW)}
    >
      <td className="px-2 py-2">
        <span className="flex min-w-0 flex-col items-start">
          <RoutingLabel provider={row.provider} model={row.model} className="min-w-0 max-w-full" />
          {figures.heavyShare === null ? null : (
            <span className="whitespace-nowrap text-faint-foreground">{figures.heavyShare}</span>
          )}
        </span>
      </td>
      <td className={COUNT_CELL}>{figures.jobs}</td>
      <OutcomeCell figure={figures.firstGreen} />
      <OutcomeCell figure={figures.continued} />
      <td className={COUNT_CELL}>{figures.unfinished}</td>
      <OutcomeCell figure={figures.costPerGreen} />
    </tr>
  );
};
