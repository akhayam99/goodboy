import { useMemo, type ReactNode } from 'react';
import { Eyebrow, Tooltip } from '@goodboy/ui';
import type { ArtifactId, SessionId } from '@goodboy/types';
import { planPartOrder } from '../../waves/planPartOrder';
import { planPartsLine } from '../../waves/planPartsLine';
import type { PlanPartRow as Row } from '../../planPartRows';
import { PlanPartRow } from './PlanPartRow';
import { PlanPartWaves } from './PlanPartWaves';

type RowParams = Readonly<{
  row: Row;
}>;

type Props = {
  readonly sessionId: SessionId;
  readonly planId: ArtifactId;
  readonly rows: ReadonlyArray<Row>;
  readonly hasRun: boolean;
  readonly onOpenPart: (row: Row) => void;
  readonly frameRow?: (params: { readonly row: Row; readonly children: ReactNode }) => ReactNode;
};

const PARTS_RULE =
  'Parts that touch the same files go one after the other; the rest can run together.';

export const PlanParts = ({ sessionId, planId, rows, hasRun, onOpenPart, frameRow }: Props) => {
  const order = useMemo(() => planPartOrder({ rows }), [rows]);
  if (rows.length === 0) {
    return null;
  }
  const renderRow = ({ row }: RowParams): ReactNode => {
    const content = (
      <PlanPartRow
        row={row}
        hasRun={hasRun}
        onOpen={() => onOpenPart(row)}
        target={{
          kind: 'planPart',
          sessionId,
          planId,
          index: row.index,
          instructions: row.instructions,
          agentId: row.agentId,
        }}
      />
    );
    return frameRow === undefined ? content : frameRow({ row, children: content });
  };
  return (
    <section aria-label="Parts" data-testid="plan-parts" className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2>
          <Eyebrow label="Parts" />
        </h2>
        <span className="text-meta tabular-nums text-faint-foreground">{rows.length}</span>
      </div>
      {hasRun ? null : (
        <Tooltip content={PARTS_RULE}>
          <p className="text-meta text-muted-foreground">
            {planPartsLine({ order, count: rows.length })}
          </p>
        </Tooltip>
      )}
      {order.hasGroups ? (
        <PlanPartWaves order={order} renderRow={renderRow} />
      ) : (
        <ol className="flex min-w-0 flex-col">
          {rows.map((row) => (
            <li key={row.index} className="min-w-0">
              {renderRow({ row })}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};
