import { Chip } from '@goodboy/ui';
import { newCountWord } from '../../../newCountWord';
import type { InboxRecord } from '../../../types';

type Props = {
  readonly records: ReadonlyArray<Pick<InboxRecord, 'key'>>;
  readonly newKeys?: ReadonlySet<string>;
};

export const TasksCountChip = ({ records, newKeys }: Props) => {
  const label = newCountWord({ records, ...(newKeys !== undefined && { newKeys }) });
  if (label === '') {
    return null;
  }
  return (
    <Chip
      kind="state"
      tone="neutral"
      emphasis="subtle"
      bordered={false}
      testId="tasks-count"
      label={label}
    />
  );
};
