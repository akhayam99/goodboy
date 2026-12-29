import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { anAssignedRecord, anInboxRecord } from '../../testing/anInboxRecord';
import type { InboxRecord } from '../../types';
import { useTaskColumns } from '.';

const WITH_PRIORITY = anAssignedRecord({ key: 'a', priority: 2 });
const WITHOUT_PRIORITY = anInboxRecord({ key: 'b' });

type Props = {
  readonly records: ReadonlyArray<InboxRecord>;
};

const mount = ({ records }: Props) =>
  renderHook((props: Props) => useTaskColumns(props), { initialProps: { records } });

describe('useTaskColumns', () => {
  it('drops a column with nothing in any row and brings it back with the first value', () => {
    const view = mount({ records: [WITHOUT_PRIORITY] });
    const keys = () => view.result.current.map((column) => column.key);

    expect(keys()).toEqual(['source', 'key', 'title', 'status', 'updated']);
    view.rerender({ records: [WITHOUT_PRIORITY, WITH_PRIORITY] });
    expect(keys()).toEqual(['source', 'key', 'title', 'status', 'priority', 'updated']);
    view.rerender({ records: [WITHOUT_PRIORITY] });
    expect(keys()).toEqual(['source', 'key', 'title', 'status', 'updated']);
  });

  it('drops the age when no row has a date', () => {
    const view = mount({ records: [{ ...WITH_PRIORITY, updatedAt: '' }] });

    expect(view.result.current.map((column) => column.key)).toEqual([
      'source',
      'key',
      'title',
      'status',
      'priority',
    ]);
  });

  it('keeps the same columns object while nothing changed, so no row draws again', () => {
    const view = mount({ records: [WITHOUT_PRIORITY] });
    const before = view.result.current;

    view.rerender({ records: [{ ...WITHOUT_PRIORITY, title: 'Refund job fails' }] });

    expect(view.result.current).toBe(before);
  });
});
