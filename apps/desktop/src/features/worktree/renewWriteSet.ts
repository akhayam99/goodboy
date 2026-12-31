import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { WriteSetEntry } from './writeSetTypes';

type Params = {
  readonly entries: ReadonlyArray<WriteSetEntry>;
  readonly holder: string;
};

export const renewWriteSet = ({ entries, holder }: Params): Promise<boolean> =>
  invokeCommand<boolean>('worktree_write_set_renew', { entries, holder });
