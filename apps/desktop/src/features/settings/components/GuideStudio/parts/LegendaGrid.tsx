import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import { sentenceCase } from '../../../../../shared/utils/sentenceCase';

type LegendaRow = {
  readonly label: string;
  readonly desc: string;
  readonly dot?: string;
  readonly node?: ReactNode;
};

type Props = {
  readonly rows: ReadonlyArray<LegendaRow>;
};

export const LegendaGrid = ({ rows }: Props) => (
  <ul className="flex flex-col gap-tight">
    {rows.map((row) => (
      <li key={row.label} className="flex items-center gap-tight">
        {row.node === undefined ? (
          <span
            aria-hidden
            className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full', row.dot)}
          />
        ) : (
          <span aria-hidden className="inline-flex w-3.5 shrink-0 justify-center">
            {row.node}
          </span>
        )}
        <span className="w-28 shrink-0 text-ui text-foreground">
          {sentenceCase({ text: row.label })}
        </span>
        <span className="text-meta text-muted-foreground">{sentenceCase({ text: row.desc })}</span>
      </li>
    ))}
  </ul>
);
