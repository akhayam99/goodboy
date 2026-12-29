import { useRef } from 'react';
import type { ListGridColumn } from '@goodboy/ui';
import { taskColumnsOf } from '../../components/InboxStudio/taskColumns';
import type { InboxRecord } from '../../types';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
};

export const useTaskColumns = ({ records }: Params): ReadonlyArray<ListGridColumn> => {
  const next = taskColumnsOf({ records });
  const columnsRef = useRef(next);
  const isSame =
    next.length === columnsRef.current.length &&
    next.every((column, index) => column === columnsRef.current[index]);
  if (!isSame) {
    columnsRef.current = next;
  }
  return columnsRef.current;
};
