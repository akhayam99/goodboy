import { EmptyLine } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';

export const NowIdleNote = () => (
  <EmptyLine className="px-3 pt-default">{`${NAMES.nothingIsRunning}.`}</EmptyLine>
);
