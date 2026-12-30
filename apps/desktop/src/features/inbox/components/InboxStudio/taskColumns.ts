import type { ListGridColumn } from '@goodboy/ui';
import { instantOf } from '../../../../shared/utils/compareIsoDesc';
import { taskKeyOf } from '../../taskKeyOf';
import { taskPriorityOf } from '../../taskPriorityOf';
import type { InboxRecord } from '../../types';

export const TASK_ROW_HEIGHT = 32;

export const TASK_COLUMNS: ReadonlyArray<ListGridColumn> = [
  { key: 'source', width: 16 },
  { key: 'key', width: 72, tone: 'hint' },
  { key: 'title', width: 'fill', isTitle: true },
  { key: 'status', width: 16 },
  { key: 'priority', width: 16 },
  { key: 'updated', width: 48, align: 'end', isNumeric: true, tone: 'hint' },
];

type FilledParams = {
  readonly record: InboxRecord;
};

const IS_FILLED = {
  key: ({ record }: FilledParams): boolean => taskKeyOf({ record }) !== '',
  priority: ({ record }: FilledParams): boolean => taskPriorityOf({ record }) !== null,
  updated: ({ record }: FilledParams): boolean => instantOf({ iso: record.updatedAt }) !== 0,
};

type ColumnsParams = {
  readonly records: ReadonlyArray<InboxRecord>;
};

export const taskColumnsOf = ({ records }: ColumnsParams): ReadonlyArray<ListGridColumn> => {
  const empty = new Set(
    Object.entries(IS_FILLED)
      .filter(([, isFilled]) => !records.some((record) => isFilled({ record })))
      .map(([key]) => key),
  );
  return empty.size === 0 ? TASK_COLUMNS : TASK_COLUMNS.filter((column) => !empty.has(column.key));
};
