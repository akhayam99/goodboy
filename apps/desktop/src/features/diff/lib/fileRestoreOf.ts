import type { FileDiff } from '@goodboy/types';
import type { DiffFileFacts } from '../../actions/kinds/diffFile';
import type { DiffFileActions } from '../components/DiffView/types';

type Params = {
  readonly file: FileDiff;
  readonly fileActions: DiffFileActions | null;
};

export const fileRestoreOf = ({ file, fileActions }: Params): DiffFileFacts['restore'] => {
  const restore = fileActions?.restore ?? null;
  return restore === null || file.status === 'renamed'
    ? null
    : { base: restore.base, run: () => restore.run(file) };
};
