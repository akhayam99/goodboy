import type { ReactNode } from 'react';
import { PANE_RHYTHM, cn } from '@goodboy/ui';
import { LocationRow } from './LocationRow';

type Props = {
  readonly cwd: string | null;
  readonly folderAction?: ReactNode;
  readonly actions?: ReactNode;
};

export const TerminalToolbar = ({ cwd, folderAction = null, actions = null }: Props) => (
  <div
    data-grid-row="1"
    className={cn('flex shrink-0 items-center gap-2 px-3', PANE_RHYTHM.firstRow)}
  >
    {cwd === null ? null : <LocationRow cwd={cwd} />}
    <span className="flex-1" />
    <div className="flex shrink-0 items-center gap-1">
      {folderAction}
      {actions}
    </div>
  </div>
);
