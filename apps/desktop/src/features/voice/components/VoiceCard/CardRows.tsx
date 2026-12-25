import type { ReactNode } from 'react';
import type { CardSteps } from '../../cardStepsOf';
import { ActGlyph } from '../ActGlyph';
import { ActLine } from '../ActLine';

type Props = {
  readonly steps: CardSteps;
  readonly asking?: ReactNode;
};

export const CardRows = ({ steps, asking }: Props) => (
  <ol data-card-steps="" className="flex min-w-0 flex-col gap-tight">
    {steps.rows.map((row) =>
      row.status === 'needs' && asking !== undefined ? (
        <li key={row.index} className="flex min-w-0 items-start gap-tight text-prose">
          <ActGlyph status="needs" />
          <div className="min-w-0 flex-1">{asking}</div>
        </li>
      ) : (
        <ActLine key={row.index} status={row.status} text={row.text} isShort />
      ),
    )}
    {steps.more === 0 ? null : (
      <li className="pl-6 text-meta text-faint-foreground">{`${steps.more} more`}</li>
    )}
  </ol>
);
