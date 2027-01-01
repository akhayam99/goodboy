import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly paths: ReadonlyArray<string>;
  readonly holder: string;
};

export const cancelWriteSet = ({ paths, holder }: Params): Promise<void> =>
  invokeCommand<void>('worktree_write_set_cancel', { paths, holder });
