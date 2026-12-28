import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { inlineMarkdownText } from './inlineMarkdownText';
import { MarkdownTable } from './MarkdownTable';
import { type CellAlign } from './parseMarkdown';
import { pathListOf } from './pathListOf';
import { pathTailsOf, type PathTails } from './pathTailsOf';
import { renderPathList } from './renderPathList';

const NUMBER_CELL_RE = /^[~<>+-]?\d[\d.,]*\s?[%A-Za-z]{0,3}$/;

const CODE_SPAN_RE = /`([^`]+)`/g;

const LONGEST_NAME = 28;

const LONGEST_TOKEN = 48;

const STICKY_HEAD_MIN_ROWS = 8;

type ColumnKind = 'number' | 'name' | 'text';

type AlignParams = {
  readonly align: CellAlign | undefined;
  readonly kind: ColumnKind | undefined;
};

const alignClass = ({ align, kind }: AlignParams): string => {
  if (align === 'center') {
    return 'text-center';
  }
  if (align === 'right' || kind === 'number') {
    return 'text-right';
  }
  return 'text-left';
};

type ColumnParams = {
  readonly rows: ReadonlyArray<ReadonlyArray<string>>;
  readonly align: CellAlign | undefined;
  readonly index: number;
};

const columnKindOf = ({ rows, align, index }: ColumnParams): ColumnKind => {
  const cells = rows
    .map((row) => inlineMarkdownText({ text: row[index] ?? '' }).trim())
    .filter((cell) => cell.length > 0);
  if (align === 'right' || (cells.length > 0 && cells.every((cell) => NUMBER_CELL_RE.test(cell)))) {
    return 'number';
  }
  return cells.every((cell) => cell.length <= LONGEST_NAME) ? 'name' : 'text';
};

const COLUMN_CLASS: Readonly<Record<ColumnKind, string>> = {
  number: 'w-px whitespace-nowrap tabular-nums',
  name: 'whitespace-nowrap',
  text: 'min-w-28',
};

type TextParams = {
  readonly text: string;
};

const hasLongToken = ({ text }: TextParams): boolean =>
  inlineMarkdownText({ text })
    .split(/[\s/]+/)
    .some((token) => token.length > LONGEST_TOKEN);

const HEAD_CLASS =
  'px-3 py-2 align-bottom text-meta font-normal text-muted-foreground first:pl-0 last:pr-0';

const CELL_CLASS =
  'px-3 py-2 align-top text-foreground first:pl-0 last:pr-0 group-data-[layout=stack]/table:min-w-0 group-data-[layout=stack]/table:p-0 group-data-[layout=stack]/table:text-left group-data-[layout=stack]/table:whitespace-normal group-data-[layout=stack]/table:wrap-anywhere';

const FIRST_CLASS =
  'group-data-[layout=scroll]/table:sticky group-data-[layout=scroll]/table:left-0 group-data-[layout=scroll]/table:z-10 group-data-[layout=scroll]/table:sticky-surface group-data-[layout=scroll]/table:pl-0';

const NAME_CELL_CLASS = 'group-data-[layout=stack]/table:block';

const FACT_CELL_CLASS =
  'group-data-[layout=stack]/table:flex group-data-[layout=stack]/table:items-baseline group-data-[layout=stack]/table:gap-default group-data-[layout=stack]/table:before:w-24 group-data-[layout=stack]/table:before:shrink-0 group-data-[layout=stack]/table:before:truncate group-data-[layout=stack]/table:before:text-meta group-data-[layout=stack]/table:before:text-muted-foreground group-data-[layout=stack]/table:before:content-[attr(data-label)]';

const EMPTY_CELL_CLASS = 'group-data-[layout=stack]/table:hidden';

type CellParams = {
  readonly text: string;
  readonly keyPrefix: string;
  readonly tails: PathTails;
};

type Props = {
  readonly keyPrefix: string;
  readonly headers: ReadonlyArray<string>;
  readonly alignments: ReadonlyArray<CellAlign>;
  readonly rows: ReadonlyArray<ReadonlyArray<string>>;
  readonly renderCell: (params: CellParams) => ReactNode;
};

export const renderTable = ({
  keyPrefix,
  headers,
  alignments,
  rows,
  renderCell,
}: Props): ReactNode => {
  const kinds = headers.map((_, index) => columnKindOf({ rows, align: alignments[index], index }));
  const labels = headers.map((header) => inlineMarkdownText({ text: header }));
  const tails = pathTailsOf({
    texts: rows.flat().flatMap((cell) => [...cell.matchAll(CODE_SPAN_RE)].map((m) => m[1] ?? '')),
  });
  const isLong = rows.length >= STICKY_HEAD_MIN_ROWS;
  return (
    <MarkdownTable key={keyPrefix}>
      <table
        role="table"
        className="w-full border-collapse wrap-normal group-data-[layout=stack]/table:block"
      >
        <thead
          role="rowgroup"
          className={cn(
            'group-data-[layout=stack]/table:sr-only',
            isLong &&
              'group-data-[layout=fit]/table:sticky group-data-[layout=fit]/table:top-0 group-data-[layout=fit]/table:z-10 group-data-[layout=fit]/table:sticky-surface',
          )}
        >
          <tr role="row" className="border-b border-border-soft">
            {headers.map((header, j) => (
              <th
                key={`${keyPrefix}-h-${j}`}
                role="columnheader"
                className={cn(
                  HEAD_CLASS,
                  kinds[j] !== undefined && COLUMN_CLASS[kinds[j]],
                  alignClass({ align: alignments[j], kind: kinds[j] }),
                  j === 0 && FIRST_CLASS,
                )}
              >
                {renderCell({ text: header, keyPrefix: `${keyPrefix}-h-${j}`, tails })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="group-data-[layout=stack]/table:block">
          {rows.map((row, ri) => (
            <tr
              key={`${keyPrefix}-r-${ri}`}
              role="row"
              className="border-b border-border-soft last:border-b-0 group-data-[layout=stack]/table:flex group-data-[layout=stack]/table:flex-col group-data-[layout=stack]/table:gap-1 group-data-[layout=stack]/table:py-2"
            >
              {row.map((cell, ci) => {
                const cellKey = `${keyPrefix}-r-${ri}-c-${ci}`;
                const paths = pathListOf({ text: cell });
                const kind = kinds[ci];
                return (
                  <td
                    key={cellKey}
                    role="cell"
                    data-label={labels[ci]}
                    className={cn(
                      CELL_CLASS,
                      kind !== undefined && COLUMN_CLASS[kind],
                      alignClass({ align: alignments[ci], kind }),
                      hasLongToken({ text: cell }) && 'min-w-40 wrap-anywhere',
                      ci === 0 ? cn(FIRST_CLASS, NAME_CELL_CLASS) : FACT_CELL_CLASS,
                      cell === '' && EMPTY_CELL_CLASS,
                    )}
                  >
                    <div className="min-w-0">
                      {paths === null
                        ? renderCell({ text: cell, keyPrefix: cellKey, tails })
                        : renderPathList({ paths, keyPrefix: cellKey, tails })}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </MarkdownTable>
  );
};
