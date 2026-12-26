import { EmptyLine } from '@goodboy/ui';
import type { ModelRowHandlers } from './modelTargetOf';
import { WeightModelRow } from './WeightModelRow';
import { WEIGHT_COPY } from './weightCopy';
import type { WeightColumn as Column } from './weightViewOf';

type Props = {
  readonly column: Column;
  readonly handlers: ModelRowHandlers;
};

export const WeightColumn = ({ column, handlers }: Props) => {
  const copy = WEIGHT_COPY[column.weight];
  return (
    <section
      aria-label={`${copy.label} models`}
      data-weight-column={column.weight}
      className="flex min-w-0 flex-col gap-tight"
    >
      <header className="flex min-w-0 flex-col">
        <h3 className="text-ui text-foreground">{copy.label}</h3>
        <p className="text-meta text-faint-foreground">{copy.job}</p>
      </header>
      {column.rows.length === 0 ? (
        <EmptyLine>No model here</EmptyLine>
      ) : (
        <ul className="relative -left-2 flex w-[calc(100%+16px)] min-w-0 flex-col">
          {column.rows.map((row) => (
            <WeightModelRow key={`${row.provider}:${row.key}`} row={row} handlers={handlers} />
          ))}
        </ul>
      )}
    </section>
  );
};
