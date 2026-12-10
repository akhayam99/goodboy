import type { ReactNode } from 'react';
import type { SessionExternalTask } from '@goodboy/types';
import { ExternalTaskChip } from './components/ExternalTaskChip';

type Params = {
  readonly task: SessionExternalTask;
};

export const linkedTaskLineOf = ({ task }: Params): ReactNode => (
  <ExternalTaskChip task={task} appearance="row" navigation="external" />
);
